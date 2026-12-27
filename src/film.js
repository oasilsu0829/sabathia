// WS 아침 영상 API (2026-12-27). 표 films는 외부(Claude)가 매일 아침 채우고, 여기서는 읽기만 한다.
//   GET /api/film  오늘(한국 날짜) 영상 코드 { date, films: { briefing?, brief? } }
// 코드에는 일정이 들어 있어 /api/today 처럼 늘 잠근다(src/index.js). 화면은 격리된 iframe 안에서만 돌린다(public/decide/film.js)
import { json } from './util.js';
import { kstDate } from './brief.js';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
export const KINDS = ['briefing', 'brief'];

export async function filmApi(req, env) {
  if (req.method !== 'GET') return json({ error: '읽기만 됩니다' }, 405);
  const q = new URL(req.url).searchParams.get('date');   // 확인용
  const date = isDate(q) ? q : kstDate();
  const { results } = await env.DB.prepare('SELECT kind, js, updated_at FROM films WHERE date = ?').bind(date).all();
  const films = {};
  for (const r of results) if (KINDS.includes(r.kind) && r.js) films[r.kind] = { js: r.js, updated_at: r.updated_at };
  return json({ date, tz: 'Asia/Seoul', films });
}
