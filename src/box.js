// Daily-boxing 배치 → 구글 캘린더 (2026-12-29)
//   GET  /api/box?date=YYYY-MM-DD   그날 캘린더로 넘긴 배치 items [{ book, start, end, title }] + 그날 일정 events
//   POST /api/box  { date, items: [{ op: 'put'|'del', book, title?, start?: 'HH:MM', end?: 'HH:MM', note? }] }
// WS에서 놓기만 하면 화면 안에만 있고, Confirm을 눌러야 여기로 온다.
// 여기서 사용자 구글 계정의 Apps Script 웹 앱(GCAL_URL)을 비밀 값(GCAL_SECRET)과 함께 부르고,
// 그 스크립트는 'Daily-boxing' 캘린더 안에서 WS가 만든 일정만 만들고 지운다(ws-glass/daily-boxing-calendar.gs).
// 성공한 것만 표 box_place 에 남겨, 다른 기기에서 열어도 같은 배치가 보이게 한다.
import { json } from './util.js';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
const isBook = (s) => /^[a-z0-9-]{1,40}$/.test(s || '');
const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
export const MAX_ITEMS = 30;

async function table(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS box_place (date TEXT NOT NULL, book TEXT NOT NULL, start TEXT NOT NULL, "end" TEXT NOT NULL, title TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (date, book))').run();
}

// 들어온 것을 검사해 Apps Script에 보낼 모양으로. 이상한 줄은 버린다
export function cleanItems(date, items) {
  if (!isDate(date) || !Array.isArray(items)) return [];
  const out = [], seen = new Set();
  for (const it of items.slice(0, MAX_ITEMS)) {
    if (!it || !isBook(it.book) || seen.has(it.book)) continue;
    if (it.op === 'del') { seen.add(it.book); out.push({ op: 'del', book: it.book }); continue; }
    if (it.op !== 'put' || !isTime(it.start) || !isTime(it.end)) continue;
    const len = toMin(it.end) - toMin(it.start);
    if (len <= 0 || len > 360) continue;
    seen.add(it.book);
    out.push({ op: 'put', book: it.book, start: it.start, end: it.end, title: String(it.title || '문제집').slice(0, 80), note: String(it.note || '').slice(0, 500) });
  }
  return out;
}

export const toScript = (date, items) => items.map((it) => it.op === 'del'
  ? { op: 'del', key: `${it.book}@${date}` }
  : { op: 'put', key: `${it.book}@${date}`, title: it.title, note: it.note, start: `${date}T${it.start}:00+09:00`, end: `${date}T${it.end}:00+09:00` });

export async function boxApi(req, env) {
  await table(env);
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const date = url.searchParams.get('date');
    if (!isDate(date)) return json({ error: 'date=YYYY-MM-DD' }, 400);
    const [placed, ev] = await env.DB.batch([
      env.DB.prepare('SELECT book, start, "end" AS "end", title FROM box_place WHERE date = ? ORDER BY start').bind(date),
      // 빈 시간을 계산할 그날 일정(gcal_events, 매일 아침 채워짐). 읽기만 한다
      env.DB.prepare('SELECT start, "end" AS "end", title, location, kind FROM gcal_events WHERE date = ? ORDER BY start').bind(date),
    ]);
    return json({ date, items: placed.results || [], events: ev.results || [], ready: !!((env.GCAL_URL || env.GCAL_SCRIPT_URL) && env.GCAL_SECRET) });
  }
  if (req.method !== 'POST') return json({ error: 'GET 또는 POST' }, 405);

  const url2 = (env.GCAL_URL || env.GCAL_SCRIPT_URL || '').trim(), secret = (env.GCAL_SECRET || '').trim();
  if (!url2 || !secret) return json({ error: '캘린더 연결(GCAL_URL·GCAL_SECRET)이 아직 없습니다' }, 503);
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url2)) return json({ error: 'GCAL_URL은 Apps Script 웹 앱 주소(…/exec)여야 합니다' }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'JSON이 아닙니다' }, 400); }
  const items = cleanItems(body.date, body.items);
  if (!items.length) return json({ error: '보낼 것이 없습니다' }, 400);

  let res, out;
  try {
    // Apps Script 웹 앱은 302로 결과 주소로 보낸다. fetch가 따라가서 결과를 받는다
    res = await fetch(url2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret, items: toScript(body.date, items) }), redirect: 'follow' });
    out = await res.json();
  } catch (err) {
    return json({ error: '캘린더 스크립트에 닿지 못했습니다', detail: String(err && err.message || err).slice(0, 200) }, 502);
  }
  if (!out || !out.ok) return json({ error: '캘린더 스크립트가 거절했습니다', detail: out && out.error }, 502);

  const done = new Set((out.done || []).map((d) => String(d.key).split('@')[0]));
  const now = Date.now(), stmts = [];
  for (const it of items) {
    if (!done.has(it.book)) continue;
    stmts.push(it.op === 'del'
      ? env.DB.prepare('DELETE FROM box_place WHERE date = ? AND book = ?').bind(body.date, it.book)
      : env.DB.prepare('INSERT OR REPLACE INTO box_place (date, book, start, "end", title, at) VALUES (?, ?, ?, ?, ?, ?)').bind(body.date, it.book, it.start, it.end, it.title, now));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true, done: [...done], skipped: items.filter((it) => !done.has(it.book)).map((it) => it.book) });
}
