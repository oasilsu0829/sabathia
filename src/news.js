// WS 'Morning Brief' 슬라이드 API (2026-12-17). 표 news_briefs는 외부(Claude)가 매일 아침 채우고, 여기서는 읽기만 한다.
//   GET /api/news  오늘(한국 날짜) 과학 뉴스 카드
// cards_json 은 카드 배열(또는 { cards: [...], question, issue }). 카드 하나:
//   { title, kind, summary, body: [문단…], why, source: { name, url }, image: { url, alt, credit }, colors: [색3], accent }
//   이름이 조금 달라도 받는다(why_interesting, source_name/source_url, image_url, category, paragraphs …). 링크·이미지는 http(s)만 남긴다
//   body 가 없으면 summary 를 빈 줄로 나눠 문단으로. colors·accent 는 #rgb/#rrggbb 만(없으면 화면이 순서대로 고른다)
//   question = 마지막 '오늘의 질문' 카드(없으면 생략). issue = 호 번호(없으면 지금까지 쌓인 날 수)
import { json } from './util.js';
import { kstDate } from './brief.js';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const web = (v) => { const s = str(v); return /^https?:\/\/\S+$/i.test(s) ? s : ''; };
const hex = (v) => { const s = str(v); return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? s : ''; };
const paras = (v) => (Array.isArray(v) ? v.map(str) : str(v).split(/\n\s*\n/)).map((x) => x.trim()).filter(Boolean);

export function normCard(c) {
  if (!c || typeof c !== 'object') return null;
  const src = c.source && typeof c.source === 'object' ? c.source : {};
  const img = c.image && typeof c.image === 'object' ? c.image : {};
  const card = {
    title: str(c.title || c.headline),
    summary: str(c.summary || c.body),
    kind: str(c.kind || c.category || c.topic),
    why: str(c.why || c.why_interesting || c.why_it_matters || c.interesting),
    source: {
      name: str(typeof c.source === 'string' ? c.source : src.name) || str(c.source_name),
      url: web(src.url) || web(c.source_url) || web(c.url) || web(c.link),
    },
    image: {
      url: web(typeof c.image === 'string' ? c.image : img.url) || web(c.image_url),
      alt: str(img.alt) || str(c.image_alt),
      credit: str(img.credit) || str(c.image_credit),
      link: web(img.link) || web(img.credit_url) || web(c.image_link),
    },
  };
  const body = paras(c.body || c.paragraphs);
  card.body = body.length ? body : paras(card.summary);
  const cs = (Array.isArray(c.colors) ? c.colors : []).map(hex).filter(Boolean).slice(0, 3);
  if (cs.length === 3) card.colors = cs;
  const acc = hex(c.accent);
  if (acc) card.accent = acc;
  return card.title ? card : null;
}

export function parseCards(text) {
  let v;
  try { v = JSON.parse(text || '[]'); } catch { return { cards: [], bad: true }; }
  const list = Array.isArray(v) ? v : v && Array.isArray(v.cards) ? v.cards : null;
  if (!list) return { cards: [], bad: true };
  const out = { cards: list.map(normCard).filter(Boolean), bad: false };
  if (!Array.isArray(v)) {
    const q = str(v.question || v.question_of_the_day);
    if (q) out.question = q;
    const n = Number(v.issue);
    if (Number.isInteger(n) && n > 0) out.issue = n;
  }
  return out;
}

export async function newsApi(req, env) {
  if (req.method !== 'GET') return json({ error: '읽기만 됩니다' }, 405);
  // ?date=YYYY-MM-DD 는 확인용(그날을 오늘로 본다). 없으면 지금 한국 날짜
  const q = new URL(req.url).searchParams.get('date');
  const today = isDate(q) ? q : kstDate();
  const row = await env.DB.prepare('SELECT date, cards_json, updated_at FROM news_briefs WHERE date = ?').bind(today).first();
  if (!row) return json({ date: today, tz: 'Asia/Seoul', news: null });
  const { cards, bad, question, issue } = parseCards(row.cards_json);
  // 호 번호: 적혀 있지 않으면 그날까지 쌓인 날 수
  const n = issue || (await env.DB.prepare('SELECT COUNT(*) AS n FROM news_briefs WHERE date <= ?').bind(today).first())?.n || 1;
  return json({ date: today, tz: 'Asia/Seoul', news: { date: row.date, updated_at: row.updated_at, issue: n, cards, ...(question ? { question } : {}), ...(bad ? { bad: true } : {}) } });
}
