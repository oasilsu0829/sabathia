// task(숙제·인강) 계산(2026-12-29). 화면(box.js)과 검사(test/tasks.mjs)가 함께 쓴다. 설계: claude.ai 문서 'WS task 시스템 설계'
const DAY = 864e5;
export const daysTo = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
export const HOUR = 60;

// 그날 할 분량. 남은 번호를 마감까지 남은 날로 나누고, 블록은 1시간 단위라 시간이 꽉 차게 번호를 더 넣는다
export function portion(t, date) {
  if (t.from_n == null || t.to_n == null) return t.planned ? null : { est: HOUR, from: null, to: null };
  // plan_n: 이날보다 앞선 날에 이미 넣어 둔 분량의 끝 번호. 같은 번호를 이틀에 겹쳐 내지 않는다
  const start = Math.max(t.from_n, (t.done_n || 0) + 1, (t.plan_n || 0) + 1), left = t.to_n - start + 1;
  if (left <= 0) return null;
  const min = t.min_per > 0 ? t.min_per : 3, days = Math.max(1, daysTo(date, t.due));   // 마감 날은 수업 날이라 세지 않는다
  const est = Math.ceil(Math.ceil(left / days) * min / HOUR) * HOUR;
  return { est, from: start, to: start + Math.min(left, Math.floor(est / min)) - 1 };
}

const WD = '일월화수목금토';
export const dueLabel = (d) => { const x = new Date(d + 'T00:00:00Z'); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}(${WD[x.getUTCDay()]})`; };

// 열린 task → 웨이브 블록(문제집 한 권과 같은 모양). 번호가 다 끝났으면 null
export function toBlock(t, date) {
  const p = portion(t, date); if (!p) return null;
  const sh = [t.book, t.title].filter(Boolean).join(' '), rng = p.from == null ? '' : p.from === p.to ? `${p.from}번` : `${p.from}~${p.to}번`;
  const num = t.from_n != null && t.to_n != null, left = daysTo(date, t.due);
  return { id: t.id, name: [sh, rng].filter(Boolean).join(' '), sh, sub: t.subject || t.academy || '', now: rng || t.title || t.book,
    num, total: num ? t.to_n - t.from_n + 1 : 1, done: num ? Math.max(0, (t.done_n || 0) - t.from_n + 1) : 0, unit: num ? '번' : '개',
    est: p.est, due: t.due, left, hot: left <= 1, src: [t.academy, t.source === 'kakao' ? '카톡' : t.source === 'me' ? '직접 입력' : ''].filter(Boolean).join(' · '), task: t };
}

// 물어볼 것: 범위를 모르는 숙제(ask), 마감이 지났는데 아직 열린 숙제
export const isLate = (t, today) => t.status === 'open' && t.due < today;

// 캘린더 "인강: V올인원 베이직·V단어 + 화학 개념" → ['V올인원 베이직','V단어','물리']
// 12/29 승찬: 화학 예습 인강은 빼고 물리를 넣는다(강의는 미정). 캘린더 제목을 고치면 이 줄은 지워도 된다
const SWAP = { '화학 개념': '물리' };
export function lecturesOf(title) {
  const m = /^\s*인강\s*:\s*(.+)$/.exec(title || ''); if (!m) return [];
  return [...new Set(m[1].split(/\s*[·+,]\s*/).map((s) => s.trim()).filter(Boolean).map((s) => SWAP[s] || s))];
}

// 과목 → 먹의 색·모양 클래스(box.html .s-*)
export const subj = (s) => ({ 수학: 's-math', 국어: 's-kor', 화학: 's-chem' }[s] || 's-etc');

// 학원별로 묶는다. 묶음은 답할 것이 있는 학원, 가까운 마감 순. 안에서는 답할 것 → 열린 것(마감 순) → 끝낸 것
export function byAcademy(tasks, today) {
  const rank = (t) => (t.status === 'done' ? 3 : t.status === 'ask' ? 0 : isLate(t, today) ? 1 : 2), m = new Map();
  for (const t of tasks) { const k = t.academy || '그 밖'; if (!m.has(k)) m.set(k, { name: k, subject: t.subject || '', items: [], left: 0 }); const g = m.get(k); g.items.push(t); if (t.status !== 'done') g.left++; }
  const key = (g) => Math.min(...g.items.map(rank)) + (g.items.find((t) => t.status !== 'done') || g.items[0]).due;
  for (const g of m.values()) g.items.sort((a, b) => rank(a) - rank(b) || a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
  return [...m.values()].sort((a, b) => key(a).localeCompare(key(b)));
}
