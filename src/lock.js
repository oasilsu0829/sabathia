// 잠금(2026-12-17, 2026-12-25 바꿈). WS 화면(/decide/*)과 /api/* 를 잠근다.
// - 처음 한 번: 긴 비밀번호(Worker secret WS_CODE)로 이 기기를 등록한다 → 기기 쿠키(sab_dev, 180일).
//   PIN이 아직 없으면 그 자리에서 4자리 PIN을 정한다(사용자가 직접. 채팅·코드에는 없다).
// - 그 뒤로는 매일: 등록한 기기에서 4자리 PIN만 넣는다 → 하루 쿠키(sab_lock, 다음 새벽 4시(한국)까지).
// - PIN은 D1 settings(k='ws_pin')에 소금 + HMAC(WS_CODE, …)로만 둔다. WS_CODE 없이 DB만으로는 되돌릴 수 없다.
// - PIN은 등록한 기기에서만 넣을 수 있고, 한 기기에서 5번 틀리면 그 기기 등록이 풀린다(다시 긴 비밀번호).
//   주소(IP)마다 15분에 10번 틀리면 잠깐 막는다(lock_try, 긴 비밀번호·PIN 함께 센다)
// - PIN 바꾸기: /lock?reset=1 → 긴 비밀번호 → 새 PIN
// - 쿠키 값은 모두 HMAC(WS_CODE) 서명. WS_CODE를 바꾸면 모든 기기·하루 쿠키가 무효. 예전(v1) 180일 쿠키는 더 이상 받지 않는다
// - WS_CODE가 없으면 잠금 대상은 열지 않는다(503 안내)
import { ensureTables } from './util.js';

const COOKIE = 'sab_lock';   // 하루 쿠키
const DEV = 'sab_dev';       // 기기 쿠키
const SET = 'sab_set';       // 긴 비밀번호 직후 10분 동안만 PIN을 정할 수 있다
const DEV_DAYS = 180;
const MAX_TRY = 10;
const WINDOW = 15 * 60e3;
const PIN_FAILS = 5;
const SET_MS = 10 * 60e3;

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const code = (env) => (env.WS_CODE || '').trim();
export const lockReady = (env) => !!code(env);

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function readCookie(req, name) {
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}
const rand = (n = 16) => b64u(crypto.getRandomValues(new Uint8Array(n)));

// 다음 새벽 4시(한국 시각, UTC+9)의 ms
export function nextDayEnd(now = Date.now()) {
  const k = now + 9 * 3600e3, d = new Date(k);
  let end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 4) - 9 * 3600e3;
  if (end <= now) end += 86400e3;
  return end;
}

// 서명한 토큰: v2.<id>.<만료>.<서명>
async function sign(c, kind, id, exp) { return `v2.${id}.${exp}.${await hmac(c, `sab-${kind}:${id}:${exp}`)}`; }
async function verify(c, kind, raw) {
  const [v, id, exp, sig] = String(raw || '').split('.');
  if (v !== 'v2' || !id || !/^\d+$/.test(exp || '') || +exp < Date.now() || !sig) return null;
  return same(sig, await hmac(c, `sab-${kind}:${id}:${exp}`)) ? id : null;
}
const cookie = (name, val, ms) => `${name}=${val}; Path=/; Max-Age=${Math.max(0, Math.floor(ms / 1000))}; HttpOnly; Secure; SameSite=Lax`;
const clear = (name) => `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export async function unlocked(req, env) {
  const c = code(env);
  if (!c) return false;
  return !!(await verify(c, 'day', readCookie(req, COOKIE)));
}

// 등록한 기기인지(서명 + 풀리지 않았는지)
async function device(req, env) {
  const c = code(env);
  const id = await verify(c, 'dev', readCookie(req, DEV));
  if (!id) return null;
  const row = await env.DB.prepare('SELECT fails, revoked FROM lock_dev WHERE id = ?').bind(id).first();
  return row && !row.revoked ? { id, fails: row.fails || 0 } : null;
}
async function pinRow(env) {
  const r = await env.DB.prepare("SELECT v FROM settings WHERE k = 'ws_pin'").first();
  try { return r ? JSON.parse(r.v) : null; } catch { return null; }
}
const pinHash = (c, salt, pin) => hmac(c, `ws-pin:${salt}:${pin}`);
// 너무 쉬운 PIN: 같은 숫자 넷, 1234·4321 같은 연속
export function weakPin(p) {
  if (/^(\d)\1{3}$/.test(p)) return true;
  const d = [...p].map(Number), up = d.every((x, i) => !i || x === d[i - 1] + 1), dn = d.every((x, i) => !i || x === d[i - 1] - 1);
  return up || dn;
}

// next는 이 주소 안의 경로만(//다른곳, 역슬래시 막기)
const safeNext = (n) => (typeof n === 'string' && /^\/(?![\/\\])/.test(n) ? n : '/decide/ws');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// mode: code(긴 비밀번호) · pin(매일 PIN) · setpin(PIN 정하기)
export function lockPage({ next = '/decide/ws', error = '', status = 401, ready = true, mode = 'code', reset = false, headers = [] } = {}) {
  const nx = `<input type="hidden" name="next" value="${esc(safeNext(next))}">`;
  const err = error ? `<p class="err" role="alert">${esc(error)}</p>` : '';
  const forms = {
    code: `<form method="post" action="/lock">${nx}<input type="hidden" name="step" value="code">${reset ? '<input type="hidden" name="reset" value="1">' : ''}
        <label for="c">긴 비밀번호</label>
        <input id="c" name="code" type="password" autocomplete="current-password" required autofocus>
        ${err}<button type="submit">${reset ? '확인하고 PIN 새로 정하기' : '이 기기 등록'}</button>
        <p class="note">${reset ? 'PIN을 바꾸려면 긴 비밀번호를 한 번 더 넣어요.' : '처음 한 번만 넣으면 돼요. 그다음부터는 매일 4자리 PIN만 넣어요.'}</p>
      </form>`,
    pin: `<form method="post" action="/lock" id="pf">${nx}<input type="hidden" name="step" value="pin">
        <label for="p">숫자 4자리</label>
        <input id="p" class="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required autofocus>
        ${err}<button type="submit">열기</button>
        <p class="note"><a href="/lock?reset=1&amp;next=${encodeURIComponent(safeNext(next))}">PIN 바꾸기</a> · <a href="/lock?out=1">이 기기 등록 풀기</a></p>
      </form>
      <script>document.getElementById('p').addEventListener('input',function(e){var v=e.target.value.replace(/\\D/g,'').slice(0,4);e.target.value=v;if(v.length===4)document.getElementById('pf').requestSubmit();});</script>`,
    setpin: `<form method="post" action="/lock">${nx}<input type="hidden" name="step" value="setpin">
        <label for="p1">새 PIN (숫자 4자리)</label>
        <input id="p1" class="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" required autofocus>
        <label for="p2" class="l2">한 번 더</label>
        <input id="p2" class="pin" name="pin2" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" required>
        ${err}<button type="submit">PIN 정하기</button>
        <p class="note">0000이나 1234처럼 쉬운 숫자는 쓸 수 없어요. 이 PIN은 모든 등록 기기에서 같아요.</p>
      </form>`,
  };
  const title = { code: '잠겨 있어요', pin: '오늘의 PIN', setpin: 'PIN 정하기' }[mode];
  const tag = { code: 'Sabathia · 기기 등록', pin: 'Sabathia · 매일 잠금', setpin: 'Sabathia · 새 PIN' }[mode];
  const body = ready ? forms[mode]
    : `<p class="err" role="alert">잠금 코드가 아직 없어요</p>
       <p class="note">Cloudflare 대시보드 → Workers → sabathia → Settings → Variables and Secrets 에 Secret <b>WS_CODE</b> 를 넣으면 열립니다.</p>`;
  const head = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex">
<meta name="theme-color" content="#080707"><title>잠김 · Sabathia</title>
<link rel="icon" href="/decide/ws-icon-192.png">`;
  // PIN(매일)·PIN 정하기는 파티클 오프닝 화면(public/lock-assets/opening.js), 긴 비밀번호는 성운 위 유리 카드
  const particle = ready && (mode === 'pin' || mode === 'setpin');
  const html = particle ? `${head}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;700&family=Noto+Sans+KR:wght@400;500&display=swap">
<link rel="preload" href="/lock-assets/halo.webp" as="image">
<link rel="stylesheet" href="/lock-assets/opening.css">
</head><body>
<main id="home" inert><div class="col"><div id="slot"></div></div></main>
<div id="lock">
  <div id="sky"><img id="halo" alt="" src="/lock-assets/halo.webp"></div>
  <h1 class="sr">${title}</h1>
  <p id="msg" role="status"></p>
  <div id="pad" role="group" aria-label="PIN 키패드"></div>
  ${mode === 'pin' ? `<nav id="lnk"><a href="/lock?reset=1&amp;next=${encodeURIComponent(safeNext(next))}">PIN 바꾸기</a><a href="/lock?out=1">이 기기 등록 풀기</a></nav>` : ''}
  <button id="snd" aria-pressed="true">소리 켬</button>
</div>
<canvas id="gl" aria-hidden="true"></canvas>
<div id="brand" aria-hidden="true"><canvas id="bn"></canvas><canvas id="bf"></canvas></div>
<audio id="au" src="/lock-assets/boot.mp3" preload="auto"></audio>
<noscript><main class="card">${body}</main></noscript>
<script id="cfg" type="application/json">${JSON.stringify({ mode, next: safeNext(next), error }).replace(/</g, '\\u003c')}</script>
<script src="/lock-assets/opening.js"></script>
</body></html>` : `${head}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;500;600;700&family=Noto+Sans+KR:wght@300;500;700&display=swap">
<style>
  :root{--deep:#0A1A2B;--warn:#FF5468}
  *{box-sizing:border-box}
  body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;color:#fff;
    background:radial-gradient(ellipse at 50% 40%,rgba(8,7,7,.15),#080707 70%),url(/lock-assets/halo.webp) 50% 38%/min(150vw,150vh) no-repeat,#080707;
    font:16px/1.5 "Inter Tight","Noto Sans KR",system-ui,-apple-system,sans-serif}
  main{width:min(380px,100%);padding:30px 26px 26px;border-radius:28px;background:rgba(8,12,20,.52);border:1px solid rgba(255,255,255,.16);
    -webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2)}
  .tag{font:600 11px/1 "Inter Tight","Noto Sans KR",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.62)}
  h1{font:300 40px/1.1 "Inter Tight","Noto Sans KR",sans-serif;margin:12px 0 26px;letter-spacing:-.03em}
  label{display:block;font-size:13px;font-weight:600;color:rgba(255,255,255,.75);margin-bottom:8px}
  .l2{margin-top:16px}
  input[type=password]{width:100%;font:600 20px/1 Inter,ui-monospace,monospace;letter-spacing:.08em;padding:14px 14px;border:1px solid rgba(255,255,255,.22);border-radius:14px;background:rgba(255,255,255,.08);color:#fff}
  input.pin{font-size:34px;letter-spacing:.6em;text-align:center;padding:14px 0 14px .6em}
  input:focus{outline:2px solid #fff;outline-offset:1px}
  button{margin-top:18px;width:100%;padding:15px;border:0;border-radius:14px;background:#fff;color:var(--deep);font:700 16px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .err{display:inline-block;margin:12px 0 0;padding:5px 10px;background:var(--warn);color:#fff;font-size:14px;font-weight:600;border-radius:8px}
  .note{margin:16px 0 0;font-size:13.5px;color:rgba(255,255,255,.68)}
  .note a{color:#fff}
</style></head><body><main>
  <div class="tag">${tag}</div>
  <h1>${title}</h1>
  ${body}
</main></body></html>`;
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  for (const c of headers) h.append('Set-Cookie', c);
  return new Response(html, { status: ready ? status : 503, headers: h });
}

const jsonRes = (body, status, cookies = []) => {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};
const ipOf = (req) => req.headers.get('CF-Connecting-IP') || 'local';
const go = (next, cookies) => {
  const h = new Headers({ Location: next, 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(null, { status: 303, headers: h });
};
async function dayCookie(c, devId, now = Date.now()) {
  const exp = nextDayEnd(now);
  return cookie(COOKIE, await sign(c, 'day', devId, exp), exp - now);
}

// /lock: GET = 지금 상태에 맞는 화면(긴 비밀번호 · PIN · PIN 정하기), POST = 확인, GET ?out=1 = 이 기기 등록 풀기, ?reset=1 = PIN 바꾸기
export async function lockRoute(req, env) {
  const url = new URL(req.url);
  if (!lockReady(env)) return lockPage({ ready: false });
  await ensureTables(env);
  const c = code(env);
  if (req.method === 'GET') {
    if (url.searchParams.has('out')) {
      const id = await verify(c, 'dev', readCookie(req, DEV));
      if (id) await env.DB.prepare('UPDATE lock_dev SET revoked = 1 WHERE id = ?').bind(id).run();
      return go('/lock', [clear(COOKIE), clear(DEV), clear(SET)]);
    }
    const next = url.searchParams.get('next') || '/decide/ws';
    const reset = url.searchParams.has('reset');
    const dev = await device(req, env);
    if (!dev || reset) return lockPage({ next, mode: 'code', reset, status: 200 });
    if (!(await pinRow(env))) return lockPage({ next, mode: 'code', status: 200 }); // PIN이 없으면 긴 비밀번호부터
    return lockPage({ next, mode: 'pin', status: 200 });
  }
  if (req.method !== 'POST') return new Response('', { status: 405 });

  let form;
  try { form = await req.formData(); } catch { form = new FormData(); }
  const next = safeNext(form.get('next'));
  const step = String(form.get('step') || 'code');
  // 파티클 잠금 화면은 fetch로 묻고(Accept: application/json) 맞으면 오프닝을 튼 뒤 직접 넘어간다
  const wantJson = (req.headers.get('Accept') || '').includes('application/json');
  const fail = (mode, error, status, headers = []) => (wantJson ? jsonRes({ ok: false, mode, error }, status, headers) : lockPage({ next, mode, error, status, headers }));
  const win = (cookies) => (wantJson ? jsonRes({ ok: true, next }, 200, cookies) : go(next, cookies));
  const ip = ipOf(req), now = Date.now();
  const row = await env.DB.prepare('SELECT n, at FROM lock_try WHERE ip = ?').bind(ip).first();
  const n = row && now - row.at < WINDOW ? row.n : 0;
  const miss = () => env.DB.prepare('INSERT INTO lock_try (ip, n, at) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET n = excluded.n, at = excluded.at')
    .bind(ip, n + 1, n ? row.at : now).run();
  const hit = () => env.DB.prepare('DELETE FROM lock_try WHERE ip = ?').bind(ip).run();

  if (step === 'setpin') {
    // 긴 비밀번호 직후(10분)에만 정할 수 있다
    const id = await verify(c, 'set', readCookie(req, SET));
    const dev = await device(req, env);
    if (!id || !dev || id !== dev.id) return fail('code', '시간이 지났어요. 긴 비밀번호를 다시 넣어 주세요', 401, [clear(SET)]);
    const p1 = String(form.get('pin') || ''), p2 = String(form.get('pin2') || '');
    if (!/^\d{4}$/.test(p1)) return fail('setpin', '숫자 4자리로 정해 주세요', 400);
    if (p1 !== p2) return fail('setpin', '두 번 넣은 PIN이 달라요', 400);
    if (weakPin(p1)) return fail('setpin', '너무 쉬운 PIN이에요', 400);
    const salt = rand(12);
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('ws_pin', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")
      .bind(JSON.stringify({ salt, hash: await pinHash(c, salt, p1), at: now })).run();
    await env.DB.prepare('UPDATE lock_dev SET fails = 0 WHERE revoked = 0').run();
    return win([clear(SET), await dayCookie(c, dev.id, now)]);
  }

  if (n >= MAX_TRY) return fail(step === 'pin' ? 'pin' : 'code', '너무 많이 틀렸어요. 15분 뒤에 다시', 429);

  if (step === 'pin') {
    const dev = await device(req, env);
    const pr = await pinRow(env);
    if (!dev || !pr) return fail('code', '이 기기는 등록이 안 되어 있어요. 긴 비밀번호를 넣어 주세요', 401, [clear(DEV)]);
    const given = String(form.get('pin') || '');
    const ok = /^\d{4}$/.test(given) && same(await pinHash(c, pr.salt, given), pr.hash);
    if (!ok) {
      await miss();
      const fails = dev.fails + 1;
      if (fails >= PIN_FAILS) {
        await env.DB.prepare('UPDATE lock_dev SET fails = ?, revoked = 1 WHERE id = ?').bind(fails, dev.id).run();
        return fail('code', `PIN을 ${PIN_FAILS}번 틀려서 이 기기 등록이 풀렸어요`, 401, [clear(DEV), clear(COOKIE)]);
      }
      await env.DB.prepare('UPDATE lock_dev SET fails = ? WHERE id = ?').bind(fails, dev.id).run();
      return fail('pin', `PIN이 맞지 않아요 (${PIN_FAILS - fails}번 남음)`, 401);
    }
    await hit();
    await env.DB.prepare('UPDATE lock_dev SET fails = 0 WHERE id = ?').bind(dev.id).run();
    return win([await dayCookie(c, dev.id, now)]);
  }

  // step === 'code': 긴 비밀번호 → 이 기기 등록
  const given = String(form.get('code') || '').trim();
  // 길이가 달라도 같은 시간이 걸리게 둘 다 HMAC으로 바꿔 비교한다
  const ok = same(await hmac(c, 'try:' + given), await hmac(c, 'try:' + c));
  const reset = !!form.get('reset');
  if (!ok) { await miss(); return lockPage({ next, mode: 'code', reset, error: '비밀번호가 맞지 않아요', status: 401 }); }
  await hit();
  const id = rand(16);
  await env.DB.prepare('INSERT INTO lock_dev (id, fails, revoked, at) VALUES (?, 0, 0, ?)').bind(id, now).run();
  const devC = cookie(DEV, await sign(c, 'dev', id, now + DEV_DAYS * 86400e3), DEV_DAYS * 86400e3);
  if (reset || !(await pinRow(env))) {
    const setC = cookie(SET, await sign(c, 'set', id, now + SET_MS), SET_MS);
    return lockPage({ next, mode: 'setpin', status: 200, headers: [devC, setC] });
  }
  return go(next, [devC, await dayCookie(c, id, now)]);
}

// 잠긴 /decide/* 에 쿠키 없이 왔을 때: 화면 이동이면 코드 입력 화면, 파일이면 401
export function lockedResponse(req, env) {
  if (!lockReady(env)) return lockPage({ ready: false });
  const url = new URL(req.url);
  const nav = req.headers.get('Sec-Fetch-Mode') === 'navigate' || (req.headers.get('Accept') || '').includes('text/html');
  if (nav) return go('/lock?next=' + encodeURIComponent(url.pathname + url.search), []);
  return new Response('locked', { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Sabathia-Lock': '1' } });
}

// 잠그지 않는 WS 파일: 설치(매니페스트·아이콘)는 쿠키 없이 받아 간다
export const publicDecide = (path) =>
  path === '/decide/ws.webmanifest' || /^\/decide\/ws-(icon-\d+|icon-maskable-\d+|apple-touch-icon)\.png$/.test(path);
