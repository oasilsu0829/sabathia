// 잠금(2026-12-17). WS 화면(/decide/*)과 /api/* 를 잠근다.
// - 처음 한 번: 긴 비밀번호(Worker secret WS_CODE)로 이 기기를 등록한다 → 기기 쿠키(sab_dev, 180일)
// - 그 뒤로는 묻지 않는다(2026-12-29 사용자 결정으로 매일 PIN을 없앰. PIN 판은 커밋 8ca1f38). 등록한 기기가 오프닝을 터치하거나
//   /lock 에 오면 하루 쿠키(sab_lock, 다음 새벽 4시(한국)까지)를 받는다. /api/* 는 이 쿠키만 보므로 요청마다 DB를 읽지 않는다
// - 주소(IP)마다 15분에 10번 틀리면 잠깐 막는다(lock_try)
// - WS 화면: 등록한 기기가 /decide/ws 를 열면 lockedShell()이 ws.html 에 <html data-lock="touch"> 를 붙여 준다(열 때마다, asksOpening).
//   오프닝은 public/decide/opening.js 가 그리고 POST /lock(step=touch)로 하루 쿠키를 받는다. ws.html·스크립트에는 개인 데이터가 없고
//   (저장소도 공개) 데이터는 /api/* 뿐이다. 오프닝 없이 열기는 /lock?plain=1
// - 이 기기 등록 풀기: /lock?out=1. 잃어버린 기기까지 모두 풀려면 WS_CODE를 바꾼다
// - 쿠키 값은 모두 HMAC(WS_CODE) 서명. WS_CODE를 바꾸면 모든 기기·하루 쿠키가 무효
// - WS_CODE가 없으면 잠금 대상은 열지 않는다(503 안내)
import { ensureTables } from './util.js';

const COOKIE = 'sab_lock';   // 하루 쿠키
const DEV = 'sab_dev';       // 기기 쿠키
const ONCE = 'sab_once';     // 오프닝에서 오류가 났을 때 오프닝 없이 한 번 연다(1분)
const DEV_DAYS = 180;
const MAX_TRY = 10;
const WINDOW = 15 * 60e3;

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
  const row = await env.DB.prepare('SELECT revoked FROM lock_dev WHERE id = ?').bind(id).first();
  return row && !row.revoked ? { id } : null;
}
// 서명만 확인(DB 안 봄): WS 스크립트·그림 같은 정적 파일용
export async function knownDevice(req, env) {
  const c = code(env);
  return !!c && !!(await verify(c, 'dev', readCookie(req, DEV)));
}
// next는 이 주소 안의 경로만(//다른곳, 역슬래시 막기)
const safeNext = (n) => (typeof n === 'string' && /^\/(?![\/\\])/.test(n) ? n : '/decide/ws');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 이 기기를 등록하는 화면(긴 비밀번호)
export function lockPage({ next = '/decide/ws', error = '', status = 401, ready = true, headers = [] } = {}) {
  const body = ready ? `<form method="post" action="/lock"><input type="hidden" name="next" value="${esc(safeNext(next))}">
        <label for="c">긴 비밀번호</label>
        <input id="c" name="code" type="password" autocomplete="current-password" required autofocus>
        ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<button type="submit">이 기기 등록</button>
        <p class="note">처음 한 번만 넣으면 돼요. 그다음부터는 터치하면 열려요.</p>
      </form>`
    : `<p class="err" role="alert">잠금 코드가 아직 없어요</p>
       <p class="note">Cloudflare 대시보드 → Workers → sabathia → Settings → Variables and Secrets 에 Secret <b>WS_CODE</b> 를 넣으면 열립니다.</p>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<meta name="theme-color" content="#026395"><title>잠김 · Sabathia</title>
<link rel="icon" href="/decide/ws-icon-192.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@500;600;700&display=swap">
<style>
  :root{--ground:#026395;--deep:#0A1A2B;--accent:#F26B3A;--warn:#FF5468}
  *{box-sizing:border-box}
  body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;color:#fff;background:var(--ground);
    font:16px/1.5 Inter,system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
  main{width:min(380px,100%);padding:30px 26px 26px;border-radius:28px;background:rgba(8,22,40,.58);border:1px solid rgba(255,255,255,.18);
    -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
  .tag{font:600 11px/1 Inter,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.62)}
  h1{font:400 44px/1.05 "Instrument Serif","Noto Serif KR",serif;margin:12px 0 26px;letter-spacing:-.01em}
  label{display:block;font-size:13px;font-weight:600;color:rgba(255,255,255,.75);margin-bottom:8px}
  input[type=password]{width:100%;font:600 20px/1 Inter,ui-monospace,monospace;letter-spacing:.08em;padding:14px 14px;border:1px solid rgba(255,255,255,.22);border-radius:14px;background:rgba(255,255,255,.08);color:#fff}
  input:focus{outline:2px solid #fff;outline-offset:1px}
  button{margin-top:18px;width:100%;padding:15px;border:0;border-radius:14px;background:#fff;color:var(--deep);font:700 16px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .err{display:inline-block;margin:12px 0 0;padding:5px 10px;background:var(--warn);color:#fff;font-size:14px;font-weight:600;border-radius:8px}
  .note{margin:16px 0 0;font-size:13.5px;color:rgba(255,255,255,.68)}
  .note a{color:#fff}
</style></head><body><main>
  <div class="tag">Sabathia · 기기 등록</div>
  <h1>잠겨 있어요</h1>
  ${body}
</main></body></html>`;
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  for (const c of headers) h.append('Set-Cookie', c);
  return new Response(html, { status: ready ? status : 503, headers: h });
}

async function registered(req, env) {
  if (!lockReady(env)) return false;
  await ensureTables(env);
  return !!(await device(req, env));
}
const isWs = (p) => /^\/decide\/ws(?:[?#]|$)/.test(p);

// 등록한 기기가 /decide/ws 를 열 때: 오프닝이 덮인 WS 화면(데이터 없음), 아니면 null
export async function lockedShell(req, env) {
  if (!isWs(new URL(req.url).pathname) || !(await registered(req, env))) return null;
  // 조건부 요청(If-None-Match)을 넘기면 304가 와서 브라우저가 열린 화면 사본을 그대로 쓴다. 주소만으로 새로 받는다
  const res = await env.ASSETS.fetch(new Request(req.url));
  if (!res.ok) return null;
  const html = (await res.text()).replace(/<html\b/, '<html data-lock="touch"');
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Sabathia-Lock': '1' } });
}

// 하루 쿠키가 있는 기기가 WS 화면을 열 때: 'open' = 오프닝부터, 'once' = 오프닝 없이 한 번(plain=1), '' = 화면 이동이 아님(서비스 워커 저장 등)
export function asksOpening(req) {
  if (!isWs(new URL(req.url).pathname)) return '';
  const mode = req.headers.get('Sec-Fetch-Mode');
  if (mode ? mode !== 'navigate' : !(req.headers.get('Accept') || '').includes('text/html')) return '';
  return readCookie(req, ONCE) ? 'once' : 'open';
}
export const clearOnce = () => clear(ONCE);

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

// /lock: GET = 등록한 기기면 바로 하루 쿠키를 주고 돌려보낸다(아니면 긴 비밀번호 화면), ?out=1 = 이 기기 등록 풀기
// POST step=touch = WS 오프닝(JSON), 그 밖의 POST = 긴 비밀번호로 기기 등록
export async function lockRoute(req, env) {
  const url = new URL(req.url);
  if (!lockReady(env)) return lockPage({ ready: false });
  await ensureTables(env);
  const c = code(env), now = Date.now();
  if (req.method === 'GET') {
    if (url.searchParams.has('out')) {
      const id = await verify(c, 'dev', readCookie(req, DEV));
      if (id) await env.DB.prepare('UPDATE lock_dev SET revoked = 1 WHERE id = ?').bind(id).run();
      return go('/lock', [clear(COOKIE), clear(DEV)]);
    }
    const next = safeNext(url.searchParams.get('next'));
    const dev = await device(req, env);
    if (!dev) return lockPage({ next, status: 200 });
    return go(next, [await dayCookie(c, dev.id, now), ...(url.searchParams.has('plain') && isWs(next) ? [cookie(ONCE, '1', 60e3)] : [])]);
  }
  if (req.method !== 'POST') return new Response('', { status: 405 });

  let form;
  try { form = await req.formData(); } catch { form = new FormData(); }
  if (form.get('step') === 'touch') {
    const dev = await device(req, env);
    const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    h.append('Set-Cookie', dev ? await dayCookie(c, dev.id, now) : clear(DEV));
    return new Response(JSON.stringify(dev ? { ok: true } : { ok: false, gone: true }), { status: dev ? 200 : 401, headers: h });
  }

  const next = safeNext(form.get('next'));
  const ip = ipOf(req);
  const row = await env.DB.prepare('SELECT n, at FROM lock_try WHERE ip = ?').bind(ip).first();
  const n = row && now - row.at < WINDOW ? row.n : 0;
  if (n >= MAX_TRY) return lockPage({ next, error: '너무 많이 틀렸어요. 15분 뒤에 다시', status: 429 });
  const given = String(form.get('code') || '').trim();
  // 길이가 달라도 같은 시간이 걸리게 둘 다 HMAC으로 바꿔 비교한다
  if (!same(await hmac(c, 'try:' + given), await hmac(c, 'try:' + c))) {
    await env.DB.prepare('INSERT INTO lock_try (ip, n, at) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET n = excluded.n, at = excluded.at')
      .bind(ip, n + 1, n ? row.at : now).run();
    return lockPage({ next, error: '비밀번호가 맞지 않아요', status: 401 });
  }
  await env.DB.prepare('DELETE FROM lock_try WHERE ip = ?').bind(ip).run();
  const id = rand(16);
  await env.DB.prepare('INSERT INTO lock_dev (id, fails, revoked, at) VALUES (?, 0, 0, ?)').bind(id, now).run();
  return go(next, [cookie(DEV, await sign(c, 'dev', id, now + DEV_DAYS * 86400e3), DEV_DAYS * 86400e3), await dayCookie(c, id, now)]);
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
