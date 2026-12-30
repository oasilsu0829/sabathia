// 잠금(2026-12-25): 긴 비밀번호로 기기 등록 → 터치로 열기(2026-12-29 PIN 없앰). node:sqlite로 D1 흉내
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { lockRoute, unlocked, lockedResponse, lockedShell, knownDevice, nextDayEnd, asksOpening } from '../src/lock.js';

const sq = new DatabaseSync(':memory:');
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => sq.prepare(sql).get(...args) ?? null,
  run: async () => { sq.prepare(sql).run(...args); return { success: true }; },
  all: async () => ({ results: sq.prepare(sql).all(...args) }),
  _exec: () => sq.prepare(sql).run(...args),
});
const DB = { prepare: (sql) => stmt(sql), batch: async (list) => list.map((s) => s._exec()) };
let asked = null;
const ASSETS = { fetch: async (r) => { asked = r; return new Response('<!doctype html>\n<html lang="ko"><body></body></html>', { headers: { ETag: '"a"' } }); } };
const env = { DB, ASSETS, WS_CODE: 'long-secret-pass' };

const jar = new Map();
const cookieHdr = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const take = (res) => { for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/Max-Age=0/.test(c)) jar.delete(k); else jar.set(k, v); } return res; };
const get = async (path) => take(await lockRoute(new Request('https://x' + path, { headers: { Cookie: cookieHdr() } }), env));
const post = async (fields) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return take(await lockRoute(new Request('https://x/lock', { method: 'POST', body: f, headers: { Cookie: cookieHdr(), 'CF-Connecting-IP': '1.2.3.4' } }), env)); };
const ws = (path = '/decide/ws', h = {}) => new Request('https://x' + path, { headers: { Cookie: cookieHdr(), ...h } });
const isOpen = () => unlocked(new Request('https://x/decide/ws', { headers: { Cookie: cookieHdr() } }), env);

// 새벽 4시(한국) 경계: 12/25 03:00 KST → 12/25 04:00 KST, 12/25 05:00 KST → 12/26 04:00 KST
assert.equal(nextDayEnd(Date.parse('2026-12-24T18:00:00Z')), Date.parse('2026-12-24T19:00:00Z'));
assert.equal(nextDayEnd(Date.parse('2026-12-24T20:00:00Z')), Date.parse('2026-12-25T19:00:00Z'));

// 쿠키 없이 화면에 오면 /lock 으로
let r = lockedResponse(new Request('https://x/decide/ws', { headers: { Accept: 'text/html' } }), env);
assert.equal(r.status, 303); assert.match(r.headers.get('Location'), /^\/lock\?next=/);
// 등록하지 않은 기기: 긴 비밀번호 화면. 터치로는 열리지 않는다
r = await get('/lock'); assert.match(await r.text(), /name="code"/); assert.equal(await isOpen(), false);
r = await post({ step: 'touch' }); assert.equal(r.status, 401); assert.deepEqual(await r.json(), { ok: false, gone: true }); assert.equal(await isOpen(), false);
r = await post({ step: 'pin', pin: '2580' }); assert.equal(r.status, 401); assert.equal(await isOpen(), false);
r = await post({ code: 'nope' }); assert.equal(r.status, 401); assert.ok(!jar.has('sab_dev'));
jar.set('sab_dev', 'v2.fake.99999999999999.abc');
r = await post({ step: 'touch' }); assert.equal(r.status, 401); assert.ok(!jar.has('sab_dev'));     // 꾸며 낸 기기 쿠키
r = await get('/lock'); assert.match(await r.text(), /name="code"/);
// 등록하면 바로 열린다
r = await post({ code: 'long-secret-pass', next: '/schedule/' }); assert.equal(r.status, 303); assert.equal(r.headers.get('Location'), '/schedule/');
assert.ok(jar.has('sab_dev')); assert.equal(await isOpen(), true);
r = await post({ code: 'long-secret-pass', next: '//evil.com' }); assert.equal(r.headers.get('Location'), '/decide/ws');
// 다음 날: 다른 앱은 /lock 을 거쳐 묻지 않고 열린다
jar.delete('sab_lock'); assert.equal(await isOpen(), false);
r = await get('/lock?next=/schedule/'); assert.equal(r.status, 303); assert.equal(r.headers.get('Location'), '/schedule/'); assert.equal(await isOpen(), true); assert.ok(!jar.has('sab_once'));
// WS: 표시가 붙은 화면(저장 금지, 조건부 요청은 넘기지 않음) → 터치하면 하루 쿠키
jar.delete('sab_lock');
r = await lockedShell(ws('/decide/ws?v=news', { 'If-None-Match': '"a"' }), env);
assert.match(await r.text(), /<html data-lock="touch" lang="ko">/); assert.equal(r.headers.get('Cache-Control'), 'private, no-store');
assert.equal(r.headers.get('X-Sabathia-Lock'), '1'); assert.equal(r.headers.get('ETag'), null); assert.equal(asked.headers.get('If-None-Match'), null);
assert.equal(await lockedShell(ws('/decide/ws.js'), env), null); assert.equal(await knownDevice(ws(), env), true);
assert.equal(await lockedShell(new Request('https://x/decide/ws'), env), null); assert.equal(await knownDevice(new Request('https://x/'), env), false);
assert.equal(await isOpen(), false);
r = await post({ step: 'touch' }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true }); assert.equal(await isOpen(), true);
// 예전 v1 쿠키는 받지 않는다
assert.equal(await unlocked(new Request('https://x/', { headers: { Cookie: 'sab_lock=v1.99999999999999.abc' } }), env), false);
// 열 때마다 오프닝: 하루 쿠키가 있어도 화면 이동이면 오프닝, 서비스 워커 저장(cors)·스크립트는 그대로
const { default: worker } = await import('../src/index.js');
const nav = { 'Sec-Fetch-Mode': 'navigate', Accept: 'text/html' };
const open = async (path, h) => take(await worker.fetch(ws(path, h), env));
r = await open('/decide/ws?v=news', nav); assert.match(await r.text(), /data-lock="touch"/);
r = await open('/decide/ws', { 'Sec-Fetch-Mode': 'cors' }); assert.ok(!/data-lock/.test(await r.text()));
assert.equal(asksOpening(ws('/decide/ws.js', nav)), ''); assert.equal(asksOpening(ws('/decide/ws', { Accept: 'text/html' })), 'open');
// 오프닝 오류: plain=1 이면 오프닝 없이 한 번만
r = await get('/lock?plain=1'); assert.equal(r.status, 303); assert.ok(jar.has('sab_once'));
r = await open('/decide/ws', nav); assert.ok(!/data-lock/.test(await r.text())); assert.ok(!jar.has('sab_once'));
r = await open('/decide/ws', nav); assert.match(await r.text(), /data-lock="touch"/);
// 등록 풀기: 옛 기기 쿠키를 다시 넣어도 열리지 않는다
const old = jar.get('sab_dev');
r = await get('/lock?out=1'); assert.equal(r.status, 303); assert.equal(await isOpen(), false); assert.ok(!jar.has('sab_dev'));
jar.set('sab_dev', old); r = await post({ step: 'touch' }); assert.equal(r.status, 401); assert.equal(await isOpen(), false);
r = await open('/api/today', {}); assert.equal(r.status, 401);
// 주소마다 15분 10번이면 맞는 비밀번호도 잠깐 막힌다
for (let i = 0; i < 10; i++) await post({ code: 'nope' });
r = await post({ code: 'long-secret-pass' }); assert.equal(r.status, 429); assert.equal(await isOpen(), false);
console.log('lock ok');
