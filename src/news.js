// WS 'Morning Brief' 슬라이드 API (2026-12-17). 표 news_briefs는 외부(Claude)가 매일 아침 채우고, 여기서는 읽기만 한다.
//   GET /api/news  오늘(한국 날짜) 과학 뉴스 카드
// cards_json 은 카드 배열(또는 { cards: [...] }). 카드 하나:
//   { title, summary, why, source: { name, url }, image: { url, alt, credit } }
//   이름이 조금 달라도 받는다(why_interesting, source_name/source_url, image_url …). 링크·이미지는 http(s)만 남긴다
import { json } from './util.js';
import { kstDate } from './brief.js';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const web = (v) => { const s = str(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };

export function normCard(c) {
  if (!c || typeof c !== 'object') return null;
  const src = c.source && typeof c.source === 'object' ? c.source : {};
  const img = c.image && typeof c.image === 'object' ? c.image : {};
  const card = {
    title: str(c.title || c.headline),
    summary: str(c.summary || c.body),
    why: str(c.why || c.why_interesting || c.interesting),
    source: {
      name: str(typeof c.source === 'string' ? c.source : src.name) || str(c.source_name),
      url: web(src.url) || web(c.source_url) || web(c.url) || web(c.link),
    },
    image: {
      url: web(typeof c.image === 'string' ? c.image : img.url) || web(c.image_url),
      alt: str(img.alt) || str(c.image_alt),
      credit: str(img.credit) || str(c.image_credit),
    },
  };
  return card.title ? card : null;
}

export function parseCards(text) {
  let v;
  try { v = JSON.parse(text || '[]'); } catch { return { cards: [], bad: true }; }
  const list = Array.isArray(v) ? v : v && Array.isArray(v.cards) ? v.cards : null;
  if (!list) return { cards: [], bad: true };
  return { cards: list.map(normCard).filter(Boolean), bad: false };
}

export async function newsApi(req, env) {
  if (req.method !== 'GET') return json({ error: '읽기만 됩니다' }, 405);
  // ?date=YYYY-MM-DD 는 확인용(그날을 오늘로 본다). 없으면 지금 한국 날짜
  const q = new URL(req.url).searchParams.get('date');
  const today = isDate(q) ? q : kstDate();
  const row = await env.DB.prepare('SELECT date, cards_json, updated_at FROM news_briefs WHERE date = ?').bind(today).first();
  if (!row) return json({ date: today, tz: 'Asia/Seoul', news: null });
  const { cards, bad } = parseCards(row.cards_json);
  return json({ date: today, tz: 'Asia/Seoul', news: { date: row.date, updated_at: row.updated_at, cards, ...(bad ? { bad: true } : {}) } });
}
