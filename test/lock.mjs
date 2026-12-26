// 잠금(2026-12-25): 긴 비밀번호로 기기 등록 → PIN 정하기 → 매일 PIN. node:sqlite로 D1 흉내
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { lockRoute, unlocked, lockedResponse, lockedShell, knownDevice, nextDayEnd, weakPin, asksPin } from '../src/lock.js';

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
const pinJson = async (pin) => { const f = new FormData(); f.set('step', 'pin'); f.set('pin', pin); return take(await lockRoute(new Request('https://x/lock', { method: 'POST', body: f, headers: { Cookie: cookieHdr(), Accept: 'application/json', 'CF-Connecting-IP': '1.2.3.4' } }), env)); };
const ws = (path = '/decide/ws', h = {}) => new Request('https://x' + path, { headers: { Cookie: cookieHdr(), ...h } });
const isOpen = () => unlocked(new Request('https://x/decide/ws', { headers: { Cookie: cookieHdr() } }), env);

assert.equal(weakPin('0000'), true); assert.equal(weakPin('1234'), true); assert.equal(weakPin('9876'), true); assert.equal(weakPin('2580'), false);
// 새벽 4시(한국) 경계: 12/25 03:00 KST → 12/25 04:00 KST, 12/25 05:00 KST → 12/26 04:00 KST
assert.equal(nextDayEnd(Date.parse('2026-12-24T18:00:00Z')), Date.parse('2026-12-24T19:00:00Z'));
assert.equal(nextDayEnd(Date.parse('2026-12-24T20:00:00Z')), Date.parse('2026-12-25T19:00:00Z'));

// 쿠키 없이 화면에 오면 /lock 으로
let r = lockedResponse(new Request('https://x/decide/ws', { headers: { Accept: 'text/html' } }), env);
assert.equal(r.status, 303); assert.match(r.headers.get('Location'), /^\/lock\?next=/);
// 처음: 긴 비밀번호 화면
r = await get('/lock'); assert.match(await r.text(), /name="step" value="code"/);
r = await post({ step: 'code', code: 'nope' }); assert.equal(r.status, 401);
r = await post({ step: 'code', code: 'long-secret-pass' }); assert.match(await r.text(), /value="setpin"/);
assert.ok(jar.has('sab_dev') && jar.has('sab_set')); assert.equal(await isOpen(), false);
// PIN 정하기: 쉬운 PIN·다른 PIN 거절
r = await post({ step: 'setpin', pin: '1111', pin2: '1111' }); assert.match(await r.text(), /너무 쉬운/);
r = await post({ step: 'setpin', pin: '2580', pin2: '2581' }); assert.match(await r.text(), /달라요/);
r = await post({ step: 'setpin', pin: '2580', pin2: '2580' }); assert.equal(r.status, 303);
assert.equal(await isOpen(), true); assert.ok(!jar.has('sab_set'));
assert.ok(!/2580/.test(JSON.stringify(sq.prepare("SELECT v FROM settings WHERE k='ws_pin'").get())));
// 다음 날: 하루 쿠키가 없으면 PIN 화면
jar.delete('sab_lock'); assert.equal(await isOpen(), false);
r = await get('/lock?next=/schedule/'); assert.match(await r.text(), /value="pin"/);
// WS로 돌아갈 때는 화면 위에서 PIN을 받는다(pin.js). 글자 입력 화면은 plain=1
r = await get('/lock?next=' + encodeURIComponent('/decide/ws?v=news')); assert.equal(r.status, 303); assert.equal(r.headers.get('Location'), '/decide/ws?v=news');
r = await get('/lock?plain=1'); assert.match(await r.text(), /value="pin"/);
// 등록한 기기: 표시가 붙은 WS 화면(저장 금지, 조건부 요청은 넘기지 않음)
r = await lockedShell(ws('/decide/ws?v=news', { 'If-None-Match': '"a"' }), env);
assert.match(await r.text(), /<html data-lock="pin" lang="ko">/); assert.equal(r.headers.get('Cache-Control'), 'private, no-store');
assert.equal(r.headers.get('X-Sabathia-Lock'), '1'); assert.equal(r.headers.get('ETag'), null); assert.equal(asked.headers.get('If-None-Match'), null);
assert.equal(await lockedShell(ws('/decide/ws.js'), env), null); assert.equal(await knownDevice(ws(), env), true);
assert.equal(await lockedShell(new Request('https://x/decide/ws'), env), null); assert.equal(await knownDevice(new Request('https://x/'), env), false);
// JSON 확인: 틀리면 남은 횟수, 맞으면 하루 쿠키
r = await pinJson('0009'); assert.equal(r.status, 401); assert.deepEqual(await r.json(), { ok: false, left: 4 }); assert.equal(await isOpen(), false);
r = await pinJson('2580'); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true }); assert.equal(await isOpen(), true); jar.delete('sab_lock');
r = await post({ step: 'pin', pin: '0000' }); assert.match(await r.text(), /4번 남음/);
r = await post({ step: 'pin', pin: '2580' }); assert.equal(r.status, 303); assert.equal(await isOpen(), true);
// setpin은 긴 비밀번호 직후가 아니면 거절(기기 쿠키만으로 PIN을 못 바꾼다)
r = await post({ step: 'setpin', pin: '3691', pin2: '3691' }); assert.match(await r.text(), /긴 비밀번호를 다시/);
// 5번 틀리면 기기 등록이 풀린다
jar.delete('sab_lock');
for (let i = 0; i < 4; i++) await post({ step: 'pin', pin: '0001' });
r = await post({ step: 'pin', pin: '0001' }); assert.match(await r.text(), /등록이 풀렸어요/); assert.ok(!jar.has('sab_dev'));
r = await post({ step: 'pin', pin: '2580' }); assert.match(await r.text(), /value="code"/);
r = await pinJson('2580'); assert.deepEqual(await r.json(), { ok: false, gone: true }); assert.equal(await lockedShell(ws(), env), null);
// 다시 긴 비밀번호: PIN이 이미 있으면 바로 열린다(새 PIN 안 물음). IP 제한이 걸렸을 수 있으니 비운다
sq.exec('DELETE FROM lock_try');
r = await post({ step: 'code', code: 'long-secret-pass' }); assert.equal(r.status, 303); assert.equal(await isOpen(), true);
// PIN 바꾸기: ?reset=1 → 긴 비밀번호 → 새 PIN
r = await get('/lock?reset=1'); assert.match(await r.text(), /PIN 새로 정하기/);
r = await post({ step: 'code', code: 'long-secret-pass', reset: '1' }); assert.match(await r.text(), /value="setpin"/);
r = await post({ step: 'setpin', pin: '3691', pin2: '3691' }); assert.equal(r.status, 303);
jar.delete('sab_lock');
r = await post({ step: 'pin', pin: '2580' }); assert.match(await r.text(), /맞지 않아요/);
r = await post({ step: 'pin', pin: '3691' }); assert.equal(r.status, 303);
// 예전 v1 쿠키는 받지 않는다
assert.equal(await unlocked(new Request('https://x/', { headers: { Cookie: 'sab_lock=v1.99999999999999.abc' } }), env), false);
// 이 기기 등록 풀기
r = await get('/lock?out=1'); assert.equal(r.status, 303); assert.equal(await isOpen(), false); assert.ok(!jar.has('sab_dev'));
// JSON으로 5번 틀려도 등록이 풀리고, 주소마다 15분 10번이면 잠깐 막힌다
sq.exec('DELETE FROM lock_try');
await post({ step: 'code', code: 'long-secret-pass' });
for (let i = 0; i < 4; i++) await pinJson('0001');
r = await pinJson('0001'); assert.deepEqual(await r.json(), { ok: false, gone: true }); assert.ok(!jar.has('sab_dev'));
await post({ step: 'code', code: 'long-secret-pass' });
sq.exec(`INSERT INTO lock_try (ip, n, at) VALUES ('1.2.3.4', 10, ${Date.now()}) ON CONFLICT(ip) DO UPDATE SET n = 10, at = excluded.at`);
r = await pinJson('3691'); assert.equal(r.status, 429); assert.deepEqual(await r.json(), { ok: false, wait: 15 });
// 열 때마다 PIN(2026-12-26): 하루 쿠키가 있어도 화면 이동이면 오프닝, 서비스 워커 저장(cors)·스크립트는 그대로
const { default: worker } = await import('../src/index.js');
sq.exec('DELETE FROM lock_try');
r = await post({ step: 'pin', pin: '3691', next: '/decide/ws' }); assert.equal(r.status, 303); assert.ok(jar.has('sab_once'));
const nav = { 'Sec-Fetch-Mode': 'navigate', Accept: 'text/html' };
const open = async (path, h) => take(await worker.fetch(ws(path, h), env));
r = await open('/decide/ws', nav); assert.ok(!/data-lock/.test(await r.text())); assert.ok(!jar.has('sab_once'));   // 글자 화면 직후 한 번은 안 묻는다
r = await open('/decide/ws', nav); assert.match(await r.text(), /data-lock="pin"/); assert.equal(await isOpen(), true);
r = await open('/decide/ws?v=news', nav); assert.match(await r.text(), /data-lock="pin"/);
r = await open('/decide/ws', { 'Sec-Fetch-Mode': 'cors' }); assert.ok(!/data-lock/.test(await r.text()));
assert.equal(asksPin(ws('/decide/ws.js', nav)), ''); assert.equal(asksPin(ws('/decide/ws', { Accept: 'text/html' })), 'pin');
r = await post({ step: 'pin', pin: '3691', next: '/schedule/' }); assert.ok(!jar.has('sab_once'));
console.log('lock ok');
