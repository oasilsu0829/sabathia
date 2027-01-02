// 숙제 task (2026-12-29)
//   GET  /api/tasks?date=YYYY-MM-DD   그날 볼 것 { items: 물어볼 것·열린 것·그날 놓았거나 끝낸 것, lectures: 그날 들은 인강 제목 }
//   POST /api/tasks { op, id, ... }
//     fill    { id, items:[{ book, title, from?, to? }] }  물어본 수업에 숙제를 채운다
//     add     { items:[{ academy, subject, book, title, from?, to?, due, ask? }] }  말한 숙제를 바로 넣는다. ask 는 그 답이 된 물어본 수업
//     unadd   { ids, asks }  방금 넣은 것 되돌리기
//     none    { id }        그 수업은 숙제 없음
//     done    { id }        끝냈다
//     upto    { id, n }     n번까지 했다(0이면 아직). 마감이 지났으면 내일로 다시 나눈다
//     reopen  { id }        되돌리기
//     lecture { date, title, on }  인강 들음 표시
// 숙제를 모으는 것은 아침 예약 작업이 D1에 직접 쓴다(카톡 시트 → tasks). 여기서는 답과 완료만 받는다.
import { json } from './util.js';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const kst = (ms = Date.now()) => new Date(ms + 9 * 36e5).toISOString().slice(0, 10);
const now = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 19) + '+09:00';
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v) => (v === '' || v == null ? null : Number.isInteger(+v) && +v >= 0 && +v < 1e5 ? +v : NaN);

export async function table(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'homework', academy TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', book TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', from_n INTEGER, to_n INTEGER, done_n INTEGER NOT NULL DEFAULT 0, assigned TEXT NOT NULL, due TEXT NOT NULL, min_per REAL NOT NULL DEFAULT 3, status TEXT NOT NULL DEFAULT 'open', note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', src_id TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS academies (name TEXT PRIMARY KEY, match_title TEXT NOT NULL, senders TEXT NOT NULL, subject TEXT NOT NULL, starts TEXT NOT NULL DEFAULT '')`).run();
}

// 입력한 숙제 줄 검사. 빈 줄은 버리고, 번호가 이상하면 null
export function cleanFill(items) {
  if (!Array.isArray(items)) return null;
  const out = [];
  for (const it of items.slice(0, 8)) {
    const book = str(it && it.book, 40), title = str(it && it.title, 60), from = num(it && it.from), to = num(it && it.to);
    if (!book && !title && from == null && to == null) continue;
    if (!book && !title) return null;
    if (Number.isNaN(from) || Number.isNaN(to) || (from == null && to != null) || (from != null && (to == null || to < from))) return null;
    out.push({ book, title, from, to });
  }
  return out.length ? out : null;
}

export async function tasksApi(req, env) {
  await table(env);
  if (req.method === 'GET') {
    const date = new URL(req.url).searchParams.get('date');
    if (!isDate(date)) return json({ error: 'date=YYYY-MM-DD' }, 400);
    const [a, l, p, ac, bk] = await env.DB.batch([
      env.DB.prepare(`SELECT * FROM tasks WHERE kind = 'homework' AND ((status IN ('ask','open') AND assigned <= ?) OR (status = 'done' AND (substr(updated_at, 1, 10) = ? OR id IN (SELECT book FROM box_place WHERE date = ?)))) ORDER BY due, assigned, id`).bind(date, date, date),
      env.DB.prepare(`SELECT title FROM tasks WHERE kind = 'lecture' AND assigned = ? AND status = 'done'`).bind(date),
      env.DB.prepare('SELECT book, title FROM box_place WHERE date >= ? AND date < ?').bind(kst(), date),
      env.DB.prepare('SELECT name, subject, match_title FROM academies ORDER BY rowid'),
      env.DB.prepare(`SELECT book, academy, MAX(assigned) AS at FROM tasks WHERE kind = 'homework' AND book <> '' GROUP BY book, academy ORDER BY at DESC LIMIT 60`)
    ]);
    // 오늘부터 이날 전까지 이미 캘린더에 넣은 분량(제목 끝의 "a~b번")
    for (const r of p.results || []) {
      const t = (a.results || []).find((x) => x.id === r.book); if (!t) continue;
      const m = /(\d+)번$/.exec(r.title || ''); t.planned = true; if (m) t.plan_n = Math.max(t.plan_n || 0, +m[1]);
    }
    return json({ date, items: a.results || [], lectures: (l.results || []).map((r) => r.title), academies: ac.results || [], books: bk.results || [] });
  }
  if (req.method !== 'POST') return json({ error: 'GET 또는 POST' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'JSON이 아닙니다' }, 400); }
  if (!b || typeof b !== 'object') return json({ error: 'JSON이 아닙니다' }, 400);

  if (b.op === 'lecture') {
    const title = str(b.title, 60);
    if (!isDate(b.date) || !title) return json({ error: '날짜와 강의가 필요합니다' }, 400);
    const id = `lec-${b.date}-${title}`;
    if (b.on) await env.DB.prepare(`INSERT OR REPLACE INTO tasks (id, kind, title, assigned, due, status, source, updated_at) VALUES (?, 'lecture', ?, ?, ?, 'done', 'calendar', ?)`).bind(id, title, b.date, b.date, now()).run();
    else await env.DB.prepare('DELETE FROM tasks WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  if (b.op === 'add') {
    const list = Array.isArray(b.items) ? b.items.slice(0, 8) : [], rows = [], asks = [];
    for (const it of list) {
      const c = cleanFill([it]), academy = str(it && it.academy, 30);
      if (!c || !academy || !isDate(it.due)) return json({ error: '학원과 내용, 마감을 확인해 주세요' }, 400);
      const ask = it.ask ? await env.DB.prepare(`SELECT id, assigned FROM tasks WHERE id = ? AND kind = 'homework' AND academy = ? AND status = 'ask'`).bind(String(it.ask), academy).first() : null;
      if (ask && !asks.includes(ask.id)) asks.push(ask.id);
      rows.push({ ...c[0], academy, subject: str(it.subject, 20), due: it.due, assigned: ask ? ask.assigned : kst(), src: ask ? ask.id : '' });
    }
    if (!rows.length) return json({ error: '넣을 숙제가 없습니다' }, 400);
    const base = `t-me-${Date.now().toString(36)}`, ids = rows.map((_, i) => `${base}-${i + 1}`);
    await env.DB.batch([
      ...rows.map((r, i) => env.DB.prepare(`INSERT INTO tasks (id, kind, academy, subject, book, title, from_n, to_n, done_n, assigned, due, min_per, status, note, source, src_id, updated_at) VALUES (?, 'homework', ?, ?, ?, ?, ?, ?, 0, ?, ?, 3, 'open', '', 'me', ?, ?)`).bind(ids[i], r.academy, r.subject, r.book, r.title, r.from, r.to, r.assigned, r.due, r.src, now())),
      ...asks.map((id) => env.DB.prepare(`UPDATE tasks SET status = 'filled', updated_at = ? WHERE id = ? AND status = 'ask'`).bind(now(), id))]);
    return json({ ok: true, ids, asks });
  }
  if (b.op === 'unadd') {
    const ids = (Array.isArray(b.ids) ? b.ids : []).filter((x) => /^t-me-[a-z0-9]+-\d$/.test(x)).slice(0, 8), asks = (Array.isArray(b.asks) ? b.asks : []).map(String).slice(0, 8);
    if (!ids.length) return json({ error: '되돌릴 것이 없습니다' }, 400);
    await env.DB.batch([
      ...asks.map((id) => env.DB.prepare(`UPDATE tasks SET status = 'ask', updated_at = ? WHERE id = ? AND status = 'filled' AND EXISTS (SELECT 1 FROM tasks n WHERE n.src_id = tasks.id AND n.id IN (${ids.map(() => '?').join(',')}))`).bind(now(), id, ...ids)),
      ...ids.map((id) => env.DB.prepare(`DELETE FROM tasks WHERE id = ? AND source = 'me' AND status = 'open' AND done_n = 0`).bind(id))]);
    return json({ ok: true });
  }

  const t = await env.DB.prepare(`SELECT * FROM tasks WHERE id = ? AND kind = 'homework'`).bind(String(b.id || '')).first();
  if (!t) return json({ error: '없는 숙제입니다' }, 404);
  const set = (status, done, due) => env.DB.prepare('UPDATE tasks SET status = ?, done_n = ?, due = ?, updated_at = ? WHERE id = ?').bind(status, done, due, now(), t.id);
  const wrong = () => json({ error: '이미 바뀐 숙제예요. 다시 열어 주세요' }, 409);

  if (b.op === 'fill') {
    if (t.status !== 'ask') return wrong();
    const items = cleanFill(b.items);
    if (!items) return json({ error: '교재나 내용을 쓰고, 번호는 시작과 끝을 모두 넣어 주세요' }, 400);
    await env.DB.batch([
      ...items.map((it, i) => env.DB.prepare(`INSERT OR REPLACE INTO tasks (id, kind, academy, subject, book, title, from_n, to_n, done_n, assigned, due, min_per, status, note, source, src_id, updated_at) VALUES (?, 'homework', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'open', '', 'me', ?, ?)`)
        .bind(`${t.id}-${i + 1}`, t.academy, t.subject, it.book, it.title, it.from, it.to, t.assigned, t.due, t.min_per, t.id, now())),
      set('filled', 0, t.due)]);
    return json({ ok: true, added: items.length });
  }
  if (b.op === 'none') { if (t.status !== 'ask') return wrong(); await set('none', 0, t.due).run(); return json({ ok: true }); }
  if (b.op === 'done') { if (t.status !== 'open') return wrong(); await set('done', t.done_n, t.due).run(); return json({ ok: true }); }
  if (b.op === 'upto') {
    if (t.status !== 'open') return wrong();
    const n = num(b.n), today = kst(), due = t.due < today ? kst(Date.now() + 864e5) : t.due;
    if (n == null || Number.isNaN(n) || (n !== 0 && (t.from_n == null || n < t.from_n || n > t.to_n))) return json({ error: `${t.from_n}번부터 ${t.to_n}번 사이로 넣어 주세요` }, 400);
    await (n !== 0 && n === t.to_n ? set('done', n, t.due) : set('open', n, due)).run();
    return json({ ok: true, done: n !== 0 && n === t.to_n });
  }
  if (b.op === 'reopen') {
    if (t.status === 'none') await set('ask', 0, t.due).run();
    else if (t.status === 'done') await set('open', t.done_n === t.to_n ? 0 : t.done_n, t.due).run();
    else return wrong();
    return json({ ok: true });
  }
  return json({ error: '모르는 요청입니다' }, 400);
}
