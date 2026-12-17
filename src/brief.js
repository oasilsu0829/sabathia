// WS '오늘' 슬라이드 API (2026-12-17). 표 briefs·gcal_events는 외부(Claude)가 매일 아침 채우고, 여기서는 읽기만 한다.
//   GET /api/today  오늘(한국 날짜) 브리프 + 오늘 일정
//   GET /api/week   오늘부터 7일치 일정, 날짜별
// 날짜는 항상 Asia/Seoul 기준이다(서버 시계는 UTC).
import { json } from './util.js';

const KST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const kstDate = (ms = Date.now()) => KST.format(new Date(ms));
export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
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

export async function briefApi(req, env, path) {
  if (req.method !== 'GET') return json({ error: '읽기만 됩니다' }, 405);
  // ?date=YYYY-MM-DD 는 확인용(그날을 오늘로 본다). 없으면 지금 한국 날짜
  const q = new URL(req.url).searchParams.get('date');
  const today = isDate(q) ? q : kstDate();

  if (path === '/api/today') {
    const [b, ev] = await env.DB.batch([
      env.DB.prepare('SELECT date, body_md, updated_at FROM briefs WHERE date = ?').bind(today),
      env.DB.prepare(`SELECT ${COLS} FROM gcal_events WHERE date = ?`).bind(today),
    ]);
    return json({ date: today, tz: 'Asia/Seoul', brief: b.results[0] || null, events: sortEvents(ev.results) });
  }
  if (path === '/api/week') {
    const to = addDays(today, 6);
    const { results } = await env.DB.prepare(`SELECT ${COLS} FROM gcal_events WHERE date BETWEEN ? AND ?`).bind(today, to).all();
    const sorted = sortEvents(results);
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i);
      return { date, events: sorted.filter((e) => e.date === date) };
    });
    return json({ from: today, to, tz: 'Asia/Seoul', days });
  }
  return json({ error: '없는 주소입니다' }, 404);
}
