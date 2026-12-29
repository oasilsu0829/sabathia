// Daily-boxing 빈 시간·배치 계산 검사. 실행: node test/boxing.mjs
import assert from 'node:assert/strict';
import { freeSlots, placedTimes, diff, hm } from '../public/decide/boxing.js';
const H = (l) => l.map(([a, b]) => hm(a) + '-' + hm(b));
// 12/30: 인강 10–12:30, 과제 20–22
assert.deepEqual(H(freeSlots([{ start: '10:00', end: '12:30' }, { start: '20:00', end: '22:00' }, { title: '방학식' }])),
  ['08:00-10:00', '13:30-15:00', '15:00-16:30', '16:30-18:00', '18:30-20:00', '22:00-23:00']);
// 장소 있는 일정은 앞뒤 20분: 12/31 클리닉 18–20 @부영
const s = H(freeSlots([{ start: '18:00', end: '20:00', location: '부영' }], { from: 960, to: 1380 }));
assert.deepEqual(s, ['16:00-17:40', '20:20-21:50', '21:50-23:00']);
// 지금 14:03이면 14:10부터
assert.equal(H(freeSlots([], { now: 843, from: 480, to: 1080 }))[0], '14:10-15:40');
// 배치 시각과 차이
const books = [{ id: 'a', name: 'A', est: 60 }, { id: 'b', name: 'B', est: 45 }];
const slots = [[810, 900]];
const t = placedTimes(books, { a: '13:30', b: '13:30' }, slots);
assert.deepEqual(t, { a: { start: '13:30', end: '14:30' }, b: { start: '14:30', end: '15:15' } });
assert.deepEqual(diff(books, t, { a: { start: '13:30', end: '14:30' } }).map((x) => x.op + x.book), ['putb']);
assert.deepEqual(diff(books, {}, { a: { start: '13:30', end: '14:30' } }).map((x) => x.op + x.book), ['dela']);
console.log('boxing ok');
