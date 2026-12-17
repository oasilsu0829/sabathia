// 잠금(2026-12-17). WS 화면(/decide/*)과 /api/* 를 비밀 코드 하나로 잠근다.
// - 코드는 Worker secret WS_CODE (대시보드 → Settings → Variables and Secrets). 코드·저장소에는 없다
// - /lock 에서 코드를 맞히면 서명한 쿠키(sab_lock, HttpOnly·Secure·SameSite=Lax, 180일)를 준다.
//   쿠키 값 = v1.<만료 ms>.<HMAC-SHA256(WS_CODE, 'sab-lock:'+만료)>. WS_CODE를 바꾸면 모든 기기의 쿠키가 무효
// - 틀린 코드는 주소(IP)마다 15분에 10번까지(lock_try 표)
// - WS_CODE가 없으면 잠금 대상은 열지 않는다(503 안내)
import { ensureTables } from './util.js';

const COOKIE = 'sab_lock';
const DAYS = 180;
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

export async function unlocked(req, env) {
  const c = code(env);
  if (!c) return false;
  const [v, exp, sig] = readCookie(req, COOKIE).split('.');
  if (v !== 'v1' || !/^\d+$/.test(exp || '') || +exp < Date.now() || !sig) return false;
  return same(sig, await hmac(c, 'sab-lock:' + exp));
}

// next는 이 주소 안의 경로만(//다른곳, 역슬래시 막기)
const safeNext = (n) => (typeof n === 'string' && /^\/(?![\/\\])/.test(n) ? n : '/decide/ws');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function lockPage({ next = '/decide/ws', error = '', status = 401, ready = true } = {}) {
  const body = ready
    ? `<form method="post" action="/lock">
        <input type="hidden" name="next" value="${esc(safeNext(next))}">
        <label for="c">코드</label>
        <input id="c" name="code" type="password" autocomplete="current-password" required autofocus>
        ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
        <button type="submit">열기</button>
      </form>`
    : `<p class="err" role="alert">잠금 코드가 아직 없어요</p>
       <p class="note">Cloudflare 대시보드 → Workers → sabathia → Settings → Variables and Secrets 에 Secret <b>WS_CODE</b> 를 넣으면 열립니다.</p>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<meta name="theme-color" content="#ffffff"><title>잠김 · Sabathia</title>
<link rel="icon" href="/decide/ws-icon-192.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hahmlet:wght@600;700&family=Space+Grotesk:wght@500;700&display=swap">
<style>
  :root{--ink:#111;--ink2:#555;--line:#d9d9d9;--accent:#026395;--warn:#d1001f}
  @media (prefers-color-scheme:dark){:root{--ink:#f1f0ec;--ink2:#a3a19b;--line:#333;--accent:#4fb3e0;color-scheme:dark}}
  *{box-sizing:border-box}
  body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;font:16px/1.5 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:var(--ink)}
  main{width:min(360px,100%)}
  .tag{font:500 12px/1 "Space Grotesk",ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--ink2)}
  h1{font:700 40px/1.1 Hahmlet,serif;margin:10px 0 28px;letter-spacing:-.01em}
  label{display:block;font-size:13px;font-weight:600;color:var(--ink2);margin-bottom:6px}
  input[type=password]{width:100%;font:500 20px/1 "Space Grotesk",ui-monospace,monospace;letter-spacing:.08em;padding:14px 12px;border:1px solid var(--line);border-radius:4px;background:transparent;color:inherit}
  input:focus{outline:2px solid var(--accent);outline-offset:1px}
  button{margin-top:16px;width:100%;padding:14px;border:0;border-radius:4px;background:var(--accent);color:#fff;font:700 16px/1 system-ui,sans-serif;cursor:pointer}
  @media (prefers-color-scheme:dark){button{color:#000}}
  .err{display:inline-block;margin:12px 0 0;padding:4px 10px;background:var(--warn);color:#fff;font-size:14px;font-weight:600;border-radius:2px}
  .note{font-size:14px;color:var(--ink2)}
</style></head><body><main>
  <div class="tag">Sabathia · Locked</div>
  <h1>잠겨 있어요</h1>
  ${body}
</main></body></html>`;
  return new Response(html, {
    status: ready ? status : 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}

const ipOf = (req) => req.headers.get('CF-Connecting-IP') || 'local';

// /lock: GET = 입력 화면, POST = 확인 후 쿠키, GET ?out=1 = 이 기기 잠그기
export async function lockRoute(req, env) {
  const url = new URL(req.url);
  if (!lockReady(env)) return lockPage({ ready: false });
  if (req.method === 'GET') {
    if (url.searchParams.has('out')) {
      return new Response(null, { status: 303, headers: { Location: '/lock', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
    }
    return lockPage({ next: url.searchParams.get('next') || '/decide/ws', status: 200 });
  }
  if (req.method !== 'POST') return new Response('', { status: 405 });

  let form;
  try { form = await req.formData(); } catch { form = new FormData(); }
  const next = safeNext(form.get('next'));
  const given = String(form.get('code') || '').trim();

  await ensureTables(env);
  const ip = ipOf(req), now = Date.now();
  const row = await env.DB.prepare('SELECT n, at FROM lock_try WHERE ip = ?').bind(ip).first();
  const n = row && now - row.at < WINDOW ? row.n : 0;
  if (n >= MAX_TRY) return lockPage({ next, error: '너무 많이 틀렸어요. 15분 뒤에 다시', status: 429 });

  const c = code(env);
  // 길이가 달라도 같은 시간이 걸리게 둘 다 HMAC으로 바꿔 비교한다
  const ok = same(await hmac(c, 'try:' + given), await hmac(c, 'try:' + c));
  if (!ok) {
    await env.DB.prepare('INSERT INTO lock_try (ip, n, at) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET n = excluded.n, at = excluded.at')
      .bind(ip, n + 1, n ? row.at : now).run();
    return lockPage({ next, error: '코드가 맞지 않아요', status: 401 });
  }
  await env.DB.prepare('DELETE FROM lock_try WHERE ip = ?').bind(ip).run();
  const exp = now + DAYS * 86400e3;
  const val = `v1.${exp}.${await hmac(c, 'sab-lock:' + exp)}`;
  return new Response(null, {
    status: 303,
    headers: {
      Location: next,
      'Set-Cookie': `${COOKIE}=${val}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
      'Cache-Control': 'no-store',
    },
  });
}

// 잠긴 /decide/* 에 쿠키 없이 왔을 때: 화면 이동이면 코드 입력 화면, 파일이면 401
export function lockedResponse(req, env) {
  if (!lockReady(env)) return lockPage({ ready: false });
  const url = new URL(req.url);
  const nav = req.headers.get('Sec-Fetch-Mode') === 'navigate' || (req.headers.get('Accept') || '').includes('text/html');
  if (nav) return lockPage({ next: url.pathname + url.search, status: 401 });
  return new Response('locked', { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Sabathia-Lock': '1' } });
}

// 잠그지 않는 WS 파일: 설치(매니페스트·아이콘)는 쿠키 없이 받아 간다
export const publicDecide = (path) =>
  path === '/decide/ws.webmanifest' || /^\/decide\/ws-(icon-\d+|icon-maskable-\d+|apple-touch-icon)\.png$/.test(path);
