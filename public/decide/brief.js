// WS '브리프' 슬라이드(2026-12-17 '오늘', 2026-12-21 다시 그림). /api/today 를 읽어 그린다(쓰지 않는다).
// 데이터는 외부(Claude)가 매일 아침 D1 briefs·gcal_events·brief_deadlines 에 채운다. 날짜는 서버가 Asia/Seoul로 정한다.
// 위에서부터(2027-01-02 사용자 의견 '오늘 페이지에 정보가 너무 많다'): 지금 하는 일 → 다음 일정 세 개 · 7일 안 마감 두 개. 브리핑 글은 그 시각 일정 밑에 한 줄로 붙고, 지난 일정·먼 마감은 접어 둔다.
// '이번 주' 슬라이드는 2026-12-21 사용자 결정으로 지웠다(서버 /api/week 는 남아 있음).
// md()·시간 계산·dday 는 순수 함수라 test/brief.mjs 가 node로 확인한다.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 마크다운 (작고 안전하게) ----------
// 먼저 전부 이스케이프하고 정해진 문법만 태그로 바꾼다. 링크는 http(s)만, 새 창 + noopener. HTML은 글자로 보인다
function inline(s) {
  const codes = [];
  let t = esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  t = t
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, txt, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${txt}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
}

export function md(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let para = [], list = null, quote = [];
  const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; };
  const flushList = () => { if (list) out.push(`<${list.tag}>${list.items.map((x) => `<li${x.done == null ? '' : ` class="task${x.done ? ' done' : ''}"`}>${x.html}</li>`).join('')}</${list.tag}>`); list = null; };
  const flushQuote = () => { if (quote.length) out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`); quote = []; };
  const flush = () => { flushPara(); flushList(); flushQuote(); };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flush(); const n = Math.min(4, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push('<hr>'); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if ((m = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/))) {
      flushPara(); flushQuote();
      const tag = /\d/.test(m[1]) ? 'ol' : 'ul';
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      const t = m[2].match(/^\[([ xX])\]\s+(.*)$/);
      list.items.push(t ? { html: inline(t[2]), done: t[1] !== ' ' } : { html: inline(m[2]), done: null });
      continue;
    }
    if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1].html += '<br>' + inline(line.trim()); continue; }
    flushList(); flushQuote();
    para.push(line);
  }
  flush();
  return out.join('\n');
}

// ---------- 시간 ----------
export const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
const KST = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const kstHM = (ms) => KST.format(new Date(ms));
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function dayLabel(date) {
  const d = new Date(date + 'T00:00:00Z');
  return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: WD[d.getUTCDay()], wd: d.getUTCDay() };
}
// 끝 시각이 없으면 1시간으로 본다(진행 중 계산용)
export function span(e) {
  const s = toMin(e.start);
  if (s == null) return null;
  let en = toMin(e.end);
  if (en == null || en <= s) en = s + 60;
  return [s, en];
}
// 지금 기준 상태: past · now · next(가장 가까운 다음 하나) · later
export function states(list, nowMin) {
  const st = {};
  let next = null;
  for (const e of list) {
    const sp = span(e);
    if (!sp) { st[e.id] = 'allday'; continue; }
    if (sp[1] <= nowMin) st[e.id] = 'past';
    else if (sp[0] <= nowMin) st[e.id] = 'now';
    else { st[e.id] = 'later'; if (!next || sp[0] < span(next)[0]) next = e; }
  }
  if (next) st[next.id] = 'next';
  return st;
}

const KINDS = { school: '학교', academy: '학원', study: '자습', plan: '계획', exam: '시험', personal: '개인', deadline: '마감', box: 'Daily-boxing' };
// 과목 색(사용자 구글 캘린더 색에 맞춤, 2026-12-24 오늘·이번 주 공통): 회색 = 학교, 파랑 = 수학, 주황 = 국어, 보라 = 화학,
// 초록 = 약속, 빨강 = 마감·급함, 노랑 = 기타. gcal_events 에는 색 칸이 없어서 제목 낱말로 나눈다. 모양은 종류로: 학원 채움 · 자습 테두리 · 계획 점선
export const CATS = { school: '학교', math: '수학', kor: '국어', chem: '화학', meet: '약속', hot: '마감·급함', etc: '기타' };
export function cat(e) {
  const t = String(e.title || '');
  if (e.kind === 'deadline' || /마감|제출|급함|긴급/.test(t)) return 'hot';
  if (e.kind === 'school' && /학교|야자|방학식|종업식|개학|조회/.test(t)) return 'school';
  if (/화학/.test(t)) return 'chem';
  if (/국어|국좋|독서|문학|언매|화작|강민철|김승리/.test(t)) return 'kor';
  if (/수학|백인대장|대수|미적|기하|확통|공통수학/.test(t)) return 'math';
  if (e.kind === 'personal' || /약속|만남|친구|생일/.test(t)) return 'meet';
  if (e.kind === 'school') return 'school';
  return 'etc';
}
const shape = (e) => (e.kind === 'study' ? 'self' : e.kind === 'plan' ? 'plan' : 'fill');
export const kindKey = (k) => (k && KINDS[k] ? k : k ? 'etc' : 'none');
const kindName = (k) => KINDS[k] || k || '';

// ---------- 불러오기 ----------
async function get(url) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (r.status === 401 || r.status === 503) return { locked: true };
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// ---------- 그리기 ----------
const loadingHtml = '<div class="bf-empty"><p class="bf-big">불러오는 중</p></div>';
const lockedHtml = (v) => `<div class="bf-empty"><p class="bf-big">잠겨 있어요</p><p>이 기기에서 코드를 다시 넣어 주세요.</p><a class="bf-btn" href="/lock?next=${encodeURIComponent('/decide/ws?v=' + v)}">코드 입력</a></div>`;
const errorHtml = '<div class="bf-empty"><p class="bf-big">불러오지 못했어요</p><p>인터넷 연결을 확인하세요.</p><button class="bf-btn" type="button" data-act="brief-retry">다시</button></div>';

// 브리핑 글의 '- **16:30 수학 학원** 숙제 두 장' 줄을 그 시각 일정의 메모로 쓴다. 글 칸은 2027-01-02 사용자 결정으로 뺐다(먼저 보는 영상과 겹침). 시각이 맞지 않는 줄은 화면에 나오지 않는다
export function memos(text) {
  const m = {};
  for (const line of String(text || '').split('\n')) {
    const x = /^\s*[-*+]\s+\*\*(\d{1,2}:\d{2})[^*]*\*\*[\s:–-]*(.+)$/.exec(line);
    if (x) m[x[1].padStart(5, '0')] = x[2].replace(/[*`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  }
  return m;
}

function evRow(e, st, memo = {}) {
  const time = e.start ? `<span class="t1 num">${esc(e.start)}</span>${e.end ? `<span class="t2 num">${esc(e.end)}</span>` : ''}` : '<span class="t1">종일</span>';
  const sub = esc(memo[e.start] || e.location || (kindName(e.kind) === e.title ? '' : kindName(e.kind)));
  return `<li class="bf-ev st-${st[e.id]} c-${cat(e)} sh-${shape(e)}"><div class="bf-time">${time}</div><i class="bf-k" aria-hidden="true"></i><div class="bf-main"><div class="bf-title">${esc(e.title)}</div>${sub ? `<div class="bf-sub">${sub}</div>` : ''}</div></li>`;
}

// 지금 하는 일. 겹치면 늦게 시작한 것(하루 띠·시간 구성과 같은 규칙). 없으면 다음 일정까지의 빈 시간
export function focus(list, nowMin) {
  const timed = list.filter(span).sort((x, y) => span(x)[0] - span(y)[0]);
  const on = timed.filter((e) => span(e)[0] <= nowMin && nowMin < span(e)[1]).pop();
  if (on) return { k: '지금', e: on, name: on.title, sub: [`${hmOf(span(on)[1])}까지`, `${hrs(span(on)[1] - nowMin)} 남음`, on.location].filter(Boolean), p: Math.round((nowMin - span(on)[0]) / (span(on)[1] - span(on)[0]) * 100) };
  const nx = timed.find((e) => span(e)[0] > nowMin);
  if (nx) return { k: '다음 일정까지', e: null, name: `${hrs(span(nx)[0] - nowMin)} 비어 있어요`, sub: [`${nx.start} ${nx.title}`] };
  return { k: '오늘', e: null, name: timed.length ? '일정이 다 끝났어요' : '일정이 없어요', sub: [] };
}
// 저녁(2027-01-02 사용자: 숙제는 거의 저녁에 몰아서 넣는다): 18시 뒤로 그날 학교·학원이 다 끝났거나 21시가 넘으면 숙제 넣기가 주인공. 시각 기준은 Claude가 정한 것
const isClass = (e) => (e.kind === 'school' || e.kind === 'academy') && span(e);
export const evening = (list, nowMin) => nowMin >= 21 * 60 || (nowMin >= 18 * 60 && list.filter(isClass).every((e) => span(e)[1] <= nowMin));
const hmOf = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// ---------- 오늘 시간 구성(2026-12-24): 06~24시를 분 단위로 칠해 종류별 시간을 센다 ----------
// 겹치면 늦게 시작한 일정이 그 시간을 가져간다(장면 고르기와 같은 규칙). 나머지는 빈 시간
export function breakdown(list, from = 6 * 60, to = 24 * 60) {
  const timed = list.map((e) => ({ e, sp: span(e) })).filter((x) => x.sp).sort((a, b) => a.sp[0] - b.sp[0]);
  const mins = {};
  for (let t = from; t < to; t++) {
    let k = 'free';
    for (const x of timed) if (x.sp[0] <= t && t < x.sp[1]) k = cat(x.e);
    mins[k] = (mins[k] || 0) + 1;
  }
  const order = ['school', 'math', 'kor', 'chem', 'meet', 'hot', 'etc', 'free'];
  return order.filter((k) => mins[k]).map((k) => ({ k, min: mins[k] }));
}
const hrs = (m) => { const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h}시간 ${r}분` : h ? `${h}시간` : `${r}분`; };
// ---------- 마감 ----------
// 오늘부터 며칠 남았나(한국 날짜끼리). 지난 마감은 서버가 빼지만 화면도 음수를 '지남'으로 둔다
export function daysUntil(today, date) {
  const a = Date.parse(today + 'T00:00:00Z'), b = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 864e5) : null;
}
export const ddayLabel = (n) => (n == null ? '' : n < 0 ? '지남' : n === 0 ? 'D-DAY' : `D-${n}`);
// 경고는 빨강(디자인 언어): 오늘·내일 마감. 일주일 안은 파랑, 그 뒤는 회색
export const ddayTone = (n) => (n == null ? 'far' : n <= 1 ? 'hot' : n <= 7 ? 'near' : 'far');

function dlRow(d, today) {
  const n = daysUntil(today, d.date), { m, d: dd, w } = dayLabel(d.date);
  const when = `${m}/${dd} ${w}${d.time ? ' ' + esc(d.time) : ''}`;
  return `<li class="bf-dl t-${ddayTone(n)}"><span class="bf-dd num">${ddayLabel(n)}</span><div class="bf-main"><div class="bf-title">${esc(d.title)}</div><div class="bf-sub"><span class="num">${when}</span>${d.note ? `<span class="dot">·</span><span>${esc(d.note)}</span>` : ''}</div></div></li>`;
}

export function renderBrief(el, data, nowMs, added = 0) {
  if (!data) { el.innerHTML = loadingHtml; return; }
  if (data.error) { el.innerHTML = errorHtml; return; }
  if (data.locked) { el.innerHTML = lockedHtml('brief'); return; }
  const list = data.events || [];
  const hm = kstHM(nowMs), nowMin = toMin(hm);
  const st = states(list, nowMin);
  const fc = focus(list, nowMin), memo = memos(data.brief && data.brief.body_md);
  const dls = (data.deadlines || []).filter((x) => x && x.title && x.date);
  const near = dls.filter((x) => daysUntil(data.date, x.date) <= 7).slice(0, 2), far = dls.filter((x) => !near.includes(x));
  const eve = evening(list, nowMin), ac = list.filter((e) => e.kind === 'academy' && span(e) && span(e)[1] <= nowMin).map((e) => e.title);
  const todo = list.filter((e) => st[e.id] !== 'past' && (eve || e !== fc.e) && e.kind !== 'deadline'), up = todo.slice(0, 3);
  const fold = (id, name, body) => `<details class="bf-more" data-f="${id}"><summary>${name}</summary>${body}</details>`;
  const evs = (up.length ? `<ol class="bf-list">${up.map((e) => evRow(e, st, memo)).join('')}</ol>` : '<p class="bf-none">남은 일정이 없어요</p>')
    + (list.length > up.length ? fold('all', `오늘 전체 ${list.length}개`, `<ol class="bf-list">${list.map((e) => evRow(e, st)).join('')}</ol>`) : '');
  const dl = (near.length ? `<ol class="bf-dls">${near.map((x) => dlRow(x, data.date)).join('')}</ol>` : '<p class="bf-none">7일 안에 마감이 없어요</p>')
    + (far.length ? fold('far', `그 뒤 마감 ${far.length}개`, `<ol class="bf-dls">${far.map((x) => dlRow(x, data.date)).join('')}</ol>`) : '');
  const day = dayLabel(data.date);
  const act = (a, t, main) => `<button class="td-b${main ? ' main' : ''}" type="button" data-act="${a}">${t}</button>`;
  const hero = eve ? `<section class="td-now eve" aria-label="숙제"><p class="k">저녁</p><h3>${added ? `숙제 ${added}개 넣었어요` : '오늘 숙제 넣기'}</h3><p class="m">${(added ? ['이제 시간에 놓으면 돼요'] : ac.length ? ac : ['한 줄에 하나씩, 여러 개를 한 번에']).map((x) => `<span>${esc(x)}</span>`).join('')}</p><div class="td-bs">${added ? act('box', 'Daily-boxing', 1) + act('hw', '더 넣기') : act('hw', '숙제 넣기', 1)}</div></section>`
    : `<section class="td-now${fc.e ? ` on c-${cat(fc.e)}` : ''}" aria-label="지금"><p class="k">${fc.k}</p><h3>${esc(fc.name)}</h3>${fc.sub.length ? `<p class="m num">${fc.sub.map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : ''}${fc.e && memo[fc.e.start] ? `<p class="memo">${esc(memo[fc.e.start])}</p>` : ''}${fc.e ? `<div class="pg" aria-hidden="true"><i style="width:${fc.p}%"></i></div>` : ''}</section>`;
  el.innerHTML = `<div class="td">
    <header class="td-d"><h2>${day.m}월 ${day.d}일 ${day.w}요일</h2><button class="td-b bf-film" type="button" data-act="film">영상 보기</button></header>
    ${hero}
    <section class="bf-sec bf-next" aria-label="다음 일정"><h3>${eve ? '남은 일정' : '다음'}</h3>${evs}</section>
    <section class="bf-sec bf-due" aria-label="마감"><h3>마감</h3>${dl}</section>
  </div>`;
}

// ---------- 연결 ----------
// mount(): 처음·화면으로 돌아올 때(1분 넘었으면)·10분마다 다시 받는다. 받은 값은 메모리에만(기기에 저장하지 않음)
// draw()는 1분마다 불러 진행 중·다음 표시만 고친다. 같은 내용이면 DOM을 다시 쓰지 않는다
// added(): 오늘 직접 넣은 숙제 수(Task 화면이 센다)
export function mountBrief({ el, nowMs, added = () => 0 }) {
  let today = null, busy = false, last = 0, prev = '';
  const open = new Set();   // 펼쳐 둔 접기는 1분마다 다시 그려도 그대로 둔다
  const draw = () => {
    const box = { innerHTML: '' };
    renderBrief(box, today, nowMs(), added());
    if (box.innerHTML === prev) return;
    prev = box.innerHTML; el.innerHTML = prev;
    for (const d of el.querySelectorAll('details')) d.open = open.has(d.dataset.f);
  };
  el.addEventListener('toggle', (e) => { const f = e.target.dataset.f; if (f && e.target.isConnected) open[e.target.open ? 'add' : 'delete'](f); }, true);
  async function load() {
    if (busy) return;
    busy = true; last = Date.now();
    const q = new URLSearchParams(location.search).get('date');
    try { today = await get('/api/today' + (q ? `?date=${encodeURIComponent(q)}` : '')); }
    catch { today = today && !today.error ? today : { error: true }; }
    busy = false;
    draw();
  }
  draw();
  load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 10 * 60e3);
  el.addEventListener('click', (e) => { if (e.target.closest('[data-act="brief-retry"]')) { today = null; draw(); load(); } });
  // 저녁에 숙제 칸에 미리 써 둘 오늘 학원 수업 제목
  const classes = () => ((today && today.events) || []).filter((e) => e.kind === 'academy' && span(e)).map((e) => e.title);
  return { draw, load, classes };
}
