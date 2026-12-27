// WS 아침 영상 검사: 아침 첫 열기 판정, API(읽기만·날짜·종류). 실행: node test/film.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { shouldAuto } from '../public/decide/film.js';
import { filmApi } from '../src/film.js';

const at = (s) => Date.parse(s + '+09:00');
assert.equal(shouldAuto(at('2026-12-28T06:55:00'), '2026-12-28', null), true);
assert.equal(shouldAuto(at('2026-12-28T06:55:00'), '2026-12-28', '2026-12-27'), true);
assert.equal(shouldAuto(at('2026-12-28T06:55:00'), '2026-12-28', '2026-12-28'), false);   // 오늘 이미 봄
assert.equal(shouldAuto(at('2026-12-28T06:55:00'), '2026-12-27', null), false);           // 어제 영상
assert.equal(shouldAuto(at('2026-12-28T06:55:00'), undefined, null), false);
assert.equal(shouldAuto(at('2026-12-28T03:59:00'), '2026-12-28', null), false);
assert.equal(shouldAuto(at('2026-12-28T04:00:00'), '2026-12-28', null), true);
assert.equal(shouldAuto(at('2026-12-28T12:00:00'), '2026-12-28', null), false);

const sq = new DatabaseSync(':memory:');
sq.exec('CREATE TABLE films (date TEXT, kind TEXT, js TEXT, updated_at TEXT, PRIMARY KEY(date, kind))');
sq.exec("INSERT INTO films VALUES ('2026-12-28','briefing','window.BRIEFING={}','x'),('2026-12-28','etc','bad','x'),('2026-12-27','brief','old','x')");
const env = { DB: { prepare: (sql) => ({ bind: (...a) => ({ all: async () => ({ results: sq.prepare(sql).all(...a) }) }) }) } };
const get = async (u, m = 'GET') => (await filmApi(new Request('https://x/api/film' + u, { method: m }), env)).json();
assert.deepEqual(Object.keys((await get('?date=2026-12-28')).films), ['briefing']);
assert.deepEqual((await get('?date=2026-12-29')).films, {});
assert.ok((await get('', 'POST')).error);
console.log('film ok');
