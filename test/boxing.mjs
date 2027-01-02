// Daily-boxing 빈 시간·배치 계산 검사. 실행: node test/boxing.mjs
import assert from 'node:assert/strict';
import { freeSlots, placedTimes, diff, hm, cutPoints, autoPlace } from '../public/decide/boxing.js';
const H = (l) => l.map(([a, b]) => hm(a) + '-' + hm(b));
// 12/30: 인강 10–12:30, 과제·복습은 빈 시간. 이어진 시간은 나누지 않는다
const D30 = [{ start: '10:00', end: '12:30', title: '인강' }, { start: '20:00', end: '22:00', title: '과제·복습' }, { title: '방학식' }];
assert.deepEqual(H(freeSlots(D30)), ['13:30-18:00', '18:30-22:00']);
// 고른 자리에서만 나눈다. 1시간이 안 남는 자리는 무시
assert.deepEqual(H(freeSlots(D30, { cuts: ['20:30', '14:30', '21:30'] })), ['13:30-14:30', '14:30-18:00', '18:30-20:30', '20:30-22:00']);
assert.deepEqual(cutPoints([1110, 1320]), ['19:30', '20:30']);
// 1/5: 화학 13–17 @목동, 17:20~18:00은 1시간이 안 돼 버린다
assert.deepEqual(H(freeSlots([D30[0], { start: '13:00', end: '17:00', title: '화학', location: '목동' }])), ['18:30-22:00']);
// 지금 14:03이면 14:10부터
assert.equal(H(freeSlots([], { now: 843 }))[0], '14:10-18:00');
// 배치 시각과 차이
const books = [{ id: 'a', name: 'A', est: 60 }, { id: 'b', name: 'B', est: 45 }];
const slots = [[810, 900]];
const t = placedTimes(books, { a: '13:30', b: '13:30' }, slots);
assert.deepEqual(t, { a: { start: '13:30', end: '14:30' }, b: { start: '14:30', end: '15:15' } });
assert.deepEqual(diff(books, t, { a: { start: '13:30', end: '14:30' } }).map((x) => x.op + x.book), ['putb']);
assert.deepEqual(diff(books, {}, { a: { start: '13:30', end: '14:30' } }).map((x) => x.op + x.book), ['dela']);
// 배치안: 마감 순서로 들어가는 가장 이른 칸에. 안 들어가는 것·뺀 것·끝낸 것은 웨이브에 남고, 이미 놓은 것은 그대로
const B3 = [{ id: 'a', est: 60 }, { id: 'b', est: 120 }, { id: 'c', est: 60 }, { id: 'd', est: 60, fin: true }, { id: 'e', est: 240 }];
const S3 = [[810, 930], [1110, 1320]];
assert.deepEqual(autoPlace(B3, {}, S3), { a: '13:30', b: '18:30', c: '13:30' });
assert.deepEqual(autoPlace(B3, { c: '18:30' }, S3, new Set(['a'])), { c: '18:30', b: '13:30' });
console.log('boxing ok');
