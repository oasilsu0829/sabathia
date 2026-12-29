// WS '오늘' 슬라이드 API (2026-12-17). 표 briefs·gcal_events는 외부(Claude)가 매일 아침 채우고, 여기서는 읽기만 한다.
//   GET /api/today  오늘(한국 날짜) 브리프 + 오늘 일정
//   GET /api/week   이번 주 월요일~일요일 일정, 날짜별(2026-12-24부터)
// /api/today 의 deadlines(2026-12-21): 표 brief_deadlines(외부가 카톡 등에서 모아 넣음) + 일정 표 events 의 kind='deadline',
// 오늘부터 DL_DAYS일 안, 가까운 순 DL_MAX개. 지난 마감은 넣지 않는다
// 날짜는 항상 Asia/Seoul 기준이다(서버 시계는 UTC).
import { json } from './util.js';

const KST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const kstDate = (ms = Date.now()) => KST.format(new Date(ms));
export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 그 날짜가 든 주의 월요일
export function weekStart(date) {
  const wd = new Date(date + 'T00:00:00Z').getUTCDay();
  return addDays(date, -((wd + 6) % 7));
}

// 종일 일정이 먼저, 그다음 시작 시각, 같으면 제목 순
export function sortEvents(list) {
  return [...list].sort((a, b) =>
    (a.date || '').localeCompare(b.date || '') ||
    (a.start ? 1 : 0) - (b.start ? 1 : 0) ||
    (a.start || '').localeCompare(b.start || '') ||
    (a.title || '').localeCompare(b.title || ''));
}

const COLS = 'id, date, start, "end" AS "end", title, location, kind, updated_at';
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
export const DL_DAYS = 60, DL_MAX = 8;

// box_place 줄 → 일정 모양. 같은 날·같은 시작·같은 제목이 gcal_events에 이미 있으면 뺀다
export function mergeBox(events, boxed) {
  const have = new Set(events.map((e) => `${e.date}|${e.start}|${e.title}`));
  return boxed.filter((b) => !have.has(`${b.date}|${b.start}|${b.title}`))
    .map((b) => ({ id: `box:${b.date}:${b.book}`, date: b.date, start: b.start, end: b.end, title: b.title, location: null, kind: 'box', updated_at: null }));
}

// 두 표의 마감을 한 모양 { title, date, time, note, from } 으로. 같은 날 같은 제목은 하나만. 날짜 → 시각(없으면 뒤) → 제목
export function mergeDeadlines(kakao = [], ev = [], max = DL_MAX) {
  const out = [], seen = new Set();
  const add = (d) => {
    const key = d.date + '|' + String(d.title).replace(/\s+/g, '');
    if (!d.title || !isDate(d.date) || seen.has(key)) return;
    seen.add(key); out.push(d);
  };
  for (const r of kakao) add({ title: r.title, date: r.date, time: null, note: r.note || '', from: r.source || 'brief' });
  for (const r of ev) add({ title: r.title, date: r.date, time: r.time || null, note: r.note || '', from: 'schedule' });
  out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title));
  return out.slice(0, max);
}

export async function briefApi(req, env, path) {
  if (req.method !== 'GET') return json({ error: '읽기만 됩니다' }, 405);
  // ?date=YYYY-MM-DD 는 확인용(그날을 오늘로 본다). 없으면 지금 한국 날짜
  const q = new URL(req.url).searchParams.get('date');
  const today = isDate(q) ? q : kstDate();

  if (path === '/api/today') {
    const until = addDays(today, DL_DAYS);
    const [b, ev, dk, de] = await env.DB.batch([
      env.DB.prepare('SELECT date, body_md, updated_at FROM briefs WHERE date = ?').bind(today),
      env.DB.prepare(`SELECT ${COLS} FROM gcal_events WHERE date = ?`).bind(today),
      env.DB.prepare('SELECT title, date, note, source FROM brief_deadlines WHERE date BETWEEN ? AND ? ORDER BY date LIMIT 20').bind(today, until),
      env.DB.prepare("SELECT title, date, time, note FROM events WHERE kind = 'deadline' AND done = 0 AND date BETWEEN ? AND ? ORDER BY date LIMIT 20").bind(today, until),
    ]);
    return json({ date: today, tz: 'Asia/Seoul', brief: b.results[0] || null, events: sortEvents(ev.results), deadlines: mergeDeadlines(dk.results, de.results) });
  }
  if (path === '/api/week') {
    // 2026-12-24 사용자 요청: 오늘부터 7일 대신 이번 주 월요일~일요일로 고정
    const from = weekStart(today), to = addDays(from, 6);
    const { results } = await env.DB.prepare(`SELECT ${COLS} FROM gcal_events WHERE date BETWEEN ? AND ?`).bind(from, to).all();
    // Daily-boxing에서 Confirm한 문제집(표 box_place, 2026-12-29)도 그 주 일정으로 보여 준다(kind 'box').
    // 아침 루틴이 Daily-boxing 캘린더를 읽어 같은 일정이 이미 있으면 겹치지 않게 뺀다. 표가 아직 없으면 건너뛴다
    let boxed = [];
    try {
      const bx = await env.DB.prepare('SELECT date, book, start, "end" AS "end", title FROM box_place WHERE date BETWEEN ? AND ?').bind(from, to).all();
      boxed = mergeBox(results, bx.results || []);
    } catch {}
    const sorted = sortEvents([...results, ...boxed]);
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(from, i);
      return { date, events: sorted.filter((e) => e.date === date) };
    });
    return json({ from, to, today, tz: 'Asia/Seoul', days });
  }
  return json({ error: '없는 주소입니다' }, 404);
}
