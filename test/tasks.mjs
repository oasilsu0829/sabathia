// 숙제 task 검사: 분량 나누기, 인강 이름, API(채우기·없음·여기까지·되돌리기). 실행: node test/tasks.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { portion, toBlock, lecturesOf, isLate, byAcademy, parseAdd } from '../public/decide/tasks.js';
import { cleanFill, tasksApi, table } from '../src/tasks.js';

const T = { id: 't-1', academy: '가학원', subject: '수학', book: '교재A', title: '로그함수', from_n: 1, to_n: 48, done_n: 0, due: '2027-01-04', min_per: 3, status: 'open' };
assert.deepEqual(portion(T, '2027-01-03'), { est: 180, from: 1, to: 48 });          // 하루 남음: 144분 → 3시간
assert.deepEqual(portion(T, '2026-12-31'), { est: 60, from: 1, to: 20 });           // 4일: 하루 12문제 → 1시간을 채워 20문제
assert.deepEqual(portion({ ...T, done_n: 40 }, '2027-01-03'), { est: 60, from: 41, to: 48 });
assert.equal(portion({ ...T, done_n: 48 }, '2027-01-03'), null);
assert.equal(portion({ ...T, plan_n: 20 }, '2027-01-01').from, 21);
assert.equal(portion({ from_n: null, planned: true, due: '2027-01-01' }, '2026-12-31'), null);
assert.equal(toBlock(T, '2026-12-31').name, '교재A 로그함수 1~20번');
assert.equal(toBlock({ ...T, from_n: null, to_n: null, title: '오답노트' }, '2026-12-31').est, 60);
assert.equal(isLate(T, '2027-01-04'), false); assert.equal(isLate(T, '2027-01-05'), true);
assert.deepEqual(lecturesOf('인강: V올인원 베이직·V단어 + 화학 개념'), ['V올인원 베이직', 'V단어', '물리']);
assert.deepEqual(lecturesOf('가학원 본수업'), []);
assert.equal(cleanFill([{ book: '', title: '' }]), null);
assert.equal(cleanFill([{ book: 'a', from: '5', to: '2' }]), null);
assert.equal(cleanFill([{ book: 'a', from: '5', to: '' }]), null);
assert.deepEqual(cleanFill([{ book: 'a', title: 'b', from: '1', to: '9' }, {}]), [{ book: 'a', title: 'b', from: 1, to: 9 }]);

const G = byAcademy([{ ...T, id: 'a', status: 'done' }, { ...T, id: 'b' }, { ...T, id: 'c', academy: '나학원', status: 'ask' }], '2027-01-01');
assert.deepEqual(G.map((g) => [g.name, g.left, g.items.map((t) => t.id).join('')]), [['나학원', 1, 'c'], ['가학원', 1, 'ba']]);

const sq = new DatabaseSync(':memory:');
const st = (sql) => { const p = { sql, args: [], bind: (...a) => (p.args = a, p), run: async () => sq.prepare(sql).run(...p.args), first: async () => sq.prepare(sql).get(...p.args) ?? null, all: async () => ({ results: sq.prepare(sql).all(...p.args) }) }; return p; };
const env = { DB: { prepare: st, batch: async (l) => { const o = []; for (const s of l) o.push(/^\s*SELECT/i.test(s.sql) ? await s.all() : await s.run()); return o; } } };
sq.exec('CREATE TABLE box_place (date TEXT, book TEXT, title TEXT)');
await table(env);
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const ins = (id, status, due, from, to) => sq.prepare(`INSERT INTO tasks (id, academy, subject, book, title, from_n, to_n, assigned, due, status, updated_at) VALUES (?, '가학원', '수학', '감자', '로그', ?, ?, '2026-12-28', ?, ?, '2026-12-28T00:00:00+09:00')`).run(id, from, to, due, status);
ins('t-ask', 'ask', '2099-01-01', null, null); ins('t-late', 'open', '2026-12-28', 1, 48);
const post = async (b) => { const r = await tasksApi(new Request('https://x/api/tasks', { method: 'POST', body: JSON.stringify(b) }), env); return { s: r.status, ...await r.json() }; };
const get = async (d = today) => (await (await tasksApi(new Request('https://x/api/tasks?date=' + d), env)).json());
assert.equal((await get()).items.length, 2);
assert.equal((await post({ op: 'none', id: 't-ask' })).ok, true);
assert.equal((await post({ op: 'reopen', id: 't-ask' })).ok, true);
assert.equal((await post({ op: 'fill', id: 't-ask', items: [{ book: '감자' , from: 3, to: 1 }] })).s, 400);
assert.equal((await post({ op: 'fill', id: 't-ask', items: [{ book: '감자', title: '삼각함수', from: 1, to: 80 }, { title: '오답' }] })).added, 2);
assert.equal((await post({ op: 'fill', id: 't-ask', items: [{ book: 'x' }] })).s, 409);
assert.deepEqual((await get()).items.map((t) => t.id), ['t-late', 't-ask-1', 't-ask-2']);
assert.equal((await post({ op: 'upto', id: 't-late', n: 99 })).s, 400);
assert.equal((await post({ op: 'upto', id: 't-late', n: 20 })).ok, true);
let l = (await get()).items.find((t) => t.id === 't-late'); assert.equal(l.done_n, 20); assert.ok(l.due > today);
assert.equal((await post({ op: 'upto', id: 't-late', n: 48 })).done, true);
assert.equal((await post({ op: 'reopen', id: 't-late' })).ok, true);
assert.equal((await get()).items.find((t) => t.id === 't-late').status, 'open');
await post({ op: 'lecture', date: today, title: 'V단어', on: true }); assert.deepEqual((await get()).lectures, ['V단어']);
await post({ op: 'lecture', date: today, title: 'V단어', on: false }); assert.deepEqual((await get()).lectures, []);
assert.equal((await post({ op: 'done', id: 'none' })).s, 404);
// 한 줄 입력 읽기
const C = { today: '2026-12-30', academies: [{ name: '가학원', subject: '수학', match_title: '가학원' }, { name: '가학원 특강', subject: '수학', match_title: '적분' }, { name: '나학원', subject: '국어', match_title: '나학원|나국어' }], books: [{ book: '교재A', academy: '가학원' }] };
const P = (x) => parseAdd(x, C).map((r) => [r.academy, r.book, r.title, r.from, r.to, r.due].join('|'));
assert.deepEqual(P('교재A 수열 1-40 금요일까지'), ['가학원|교재A|수열|1|40|2027-01-01']);
assert.deepEqual(P('교재A 수열 1~40번, 급수 1-20 1/4까지'), ['가학원|교재A|수열|1|40|2027-01-04', '가학원|교재A|급수|1|20|2027-01-04']);
assert.deepEqual(P('국어 오답노트 내일'), ['나학원||오답노트|||2026-12-31']);
assert.deepEqual(P('나학원 모의고사 4~6회 다음 주 월요일까지'), ['나학원||모의고사 4~6회|||2027-01-04']);
assert.deepEqual(P('가학원 특강 유인물 30번까지 3일 뒤'), ['가학원 특강||유인물|1|30|2027-01-02']);
assert.deepEqual(P('독서록 31일까지'), ['||독서록|||2026-12-31']);
assert.deepEqual(P('국어 4,5회 수요일'), ['나학원||4,5회|||2027-01-06']);
assert.deepEqual(P('국어 토론 준비'), ['나학원||토론 준비|||']);
assert.deepEqual(P('  '), []);
const add = { academy: '가학원', subject: '수학', book: '교재A', title: '수열', from: 1, to: 40, due: '2099-01-02' };
assert.equal((await post({ op: 'add', items: [{ ...add, due: '내일' }] })).s, 400);
assert.equal((await post({ op: 'add', items: [{ ...add, academy: '' }] })).s, 400);
ins('t-ask2', 'ask', '2099-01-01', null, null);
const A = await post({ op: 'add', items: [{ ...add, ask: 't-ask2' }, { ...add, title: '급수', from: null, to: null }] });
assert.equal(A.ids.length, 2); assert.deepEqual(A.asks, ['t-ask2']);
let g2 = await get(); assert.ok(g2.items.some((t) => t.id === A.ids[0] && t.assigned === '2026-12-28')); assert.ok(!g2.items.some((t) => t.id === 't-ask2')); assert.ok(g2.books.some((b) => b.book === '교재A'));
assert.equal((await post({ op: 'unadd', ids: ['t-late'], asks: [] })).s, 400);
assert.equal((await post({ op: 'unadd', ids: [A.ids[1], A.ids[0]], asks: A.asks })).ok, true);
g2 = await get(); assert.ok(g2.items.some((t) => t.id === 't-ask2')); assert.ok(!g2.items.some((t) => A.ids.includes(t.id)));
sq.prepare('INSERT INTO box_place VALUES (?, ?, ?)').run(today, 't-late', '감자 로그 1~20번');
assert.equal((await get('2098-01-01')).items.find((t) => t.id === 't-late').plan_n, 20);
assert.equal((await get()).items.find((t) => t.id === 't-late').plan_n, undefined);
console.log('tasks ok');
