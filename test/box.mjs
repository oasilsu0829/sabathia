// Daily-boxing → 캘린더 API 검사: 입력 검사, Apps Script로 보내는 모양, 성공한 것만 표에 남기기. 실행: node test/box.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cleanItems, toScript, boxApi } from '../src/box.js';

const D = '2026-12-30';
assert.deepEqual(cleanItems('bad', [{ op: 'put', book: 'a', start: '13:30', end: '15:00' }]), []);
const c = cleanItems(D, [
  { op: 'put', book: 'gamja', title: '대수 감자 베이직', start: '13:30', end: '15:00' },
  { op: 'put', book: 'gamja', start: '16:00', end: '17:00' },            // 같은 책 두 번 → 처음 것만
  { op: 'put', book: 'Bad!', start: '13:30', end: '14:00' },             // 이상한 id
  { op: 'put', book: 'x', start: '15:00', end: '14:00' },                // 끝이 앞
  { op: 'put', book: 'y', start: '08:00', end: '15:00' },                // 6시간 넘음
  { op: 'del', book: 'suryeok' },
  { op: 'zap', book: 'z' }]);
assert.deepEqual(c.map((x) => x.op + ':' + x.book), ['put:gamja', 'del:suryeok']);
assert.deepEqual(toScript(D, c), [
  { op: 'put', key: 'gamja@2026-12-30', title: '대수 감자 베이직', note: '', start: '2026-12-30T13:30:00+09:00', end: '2026-12-30T15:00:00+09:00' },
  { op: 'del', key: 'suryeok@2026-12-30' }]);

// D1 흉내
const sq = new DatabaseSync(':memory:');
const st = (sql) => { const p = { sql, args: [], bind: (...a) => (p.args = a, p), run: async () => sq.prepare(sql).run(...p.args), all: async () => ({ results: sq.prepare(sql).all(...p.args) }) }; return p; };
const DB = { prepare: st, batch: async (list) => { const out = []; for (const s of list) out.push(/^\s*SELECT/i.test(s.sql) ? await s.all() : await s.run()); return out; } };
sq.exec(`CREATE TABLE box_place (date TEXT NOT NULL, book TEXT NOT NULL, start TEXT NOT NULL, "end" TEXT NOT NULL, title TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (date, book))`);
sq.exec(`CREATE TABLE gcal_events (date TEXT, start TEXT, "end" TEXT, title TEXT, location TEXT, kind TEXT)`);
sq.exec(`INSERT INTO gcal_events VALUES ('${D}','10:00','12:30','인강',NULL,'study')`);
sq.exec(`INSERT INTO box_place VALUES ('${D}','suryeok','16:00','17:00','대수 수력충전',1)`);

const URL1 = 'https://script.google.com/macros/s/AKfyc_test-1/exec';
let sent = null;
globalThis.fetch = async (u, o) => { sent = { u, body: JSON.parse(o.body) }; return { json: async () => ({ ok: true, done: [{ key: 'gamja@' + D, op: 'put' }, { key: 'suryeok@' + D, op: 'del' }] }) }; };
const post = (env, body) => boxApi(new Request('https://x/api/box', { method: 'POST', body: JSON.stringify(body) }), env);

// 연결 전이면 503, 주소 모양이 틀리면 500
assert.equal((await post({ DB }, { date: D, items: c })).status, 503);
assert.equal((await post({ DB, GCAL_URL: 'https://evil.example/exec', GCAL_SECRET: 's' }, { date: D, items: c })).status, 500);

const env = { DB, GCAL_URL: URL1, GCAL_SECRET: 'sek' };
const r = await post(env, { date: D, items: [{ op: 'put', book: 'gamja', title: '대수 감자 베이직', start: '13:30', end: '15:00' }, { op: 'del', book: 'suryeok' }] });
assert.equal(r.status, 200);
assert.equal(sent.u, URL1);
assert.equal(sent.body.secret, 'sek');
const g = await (await boxApi(new Request(`https://x/api/box?date=${D}`), env)).json();
assert.deepEqual(g.items, [{ book: 'gamja', start: '13:30', end: '15:00', title: '대수 감자 베이직' }]);
assert.equal(g.ready, true);
assert.equal(g.events[0].title, '인강');

// 스크립트가 거절하면 표는 그대로
globalThis.fetch = async () => ({ json: async () => ({ ok: false, error: 'denied' }) });
assert.equal((await post(env, { date: D, items: [{ op: 'del', book: 'gamja' }] })).status, 502);
assert.equal((await (await boxApi(new Request(`https://x/api/box?date=${D}`), env)).json()).items.length, 1);
console.log('box ok');

// 주간 보드에 Confirm한 배치 합치기
import { mergeBox } from '../src/brief.js';
const mb = mergeBox([{ date: D, start: '13:30', title: '대수 감자 베이직' }], [{ date: D, book: 'gamja', start: '13:30', end: '15:00', title: '대수 감자 베이직' }, { date: D, book: 'core', start: '16:00', end: '16:45', title: '미적분Ⅰ Core' }]);
assert.deepEqual(mb.map((x) => x.id), ['box:2026-12-30:core']);
assert.equal(mb[0].kind, 'box');
console.log('mergeBox ok');
