// WS '이번 주' 슬라이드(2026-12-23 시안, 2026-12-24 이번 주 월~일 고정·글라스 하이파이): 이번 주 월요일부터 7일을 칸으로 나란히 놓고 일정을 종류별 색 블록으로 그린다. 보기 전용.
// /api/week(gcal_events, 오늘부터 7일, 한국 날짜)를 읽기만 한다. 기기에 아무것도 저장하지 않는다.
// 색(사용자 구글 캘린더 색에 맞춤): 회색 = 학교·야자(칸 전체에 깔리는 띠), 파랑 = 수학, 주황(탠저린) = 국어, 보라(그레이프) = 화학,
// 초록 = 약속, 빨강 = 마감·급한 일. 학원(kind academy)은 채운 블록, 자습(kind study)은 테두리만, 계획(kind plan)은 점선.
// gcal_events 에는 색 칸이 없어서 제목 낱말로 나눈다(cat). 겹치는 일정은 옆으로 나눠 놓는다(lanes).
// 주 바꾸기(2026-12-29 사용자 요청): 큰 날짜(12.28 – 1.3)를 누르면 여덟 주(보는 주 앞 두 주~뒤 다섯 주)가 펼쳐진다. 고르면 /api/week?date=그 주 월요일. 다시 열면 이번 주부터.
// 지금 시각 = 오늘 칸에 가로선. 끝난 일정은 흐리게.
import { toMin, kstHM, dayLabel, span, CATS, cat, breakdown } from './brief.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KSTD = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const kstDate = (ms) => KSTD.format(new Date(ms));
const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// 과목 색 나누기(cat)·이름(CATS)은 오늘 슬라이드와 함께 쓰려고 brief.js로 옮겼다(2026-12-24)
export { CATS, cat };

// 학교·야자처럼 긴 '자리' 일정은 칸 전체에 깔리는 띠로, 나머지는 그 위 블록으로
const isBand = (e) => cat(e) === 'school' && span(e) && span(e)[1] - span(e)[0] >= 120;

// 겹치는 블록끼리 묶어 칸(lane)을 나눈다(구글 캘린더처럼 옆으로 나란히): { e, s, en, l, n, w }
// 2026-12-24 다시 씀: 짧은 일정도 화면에서 MIN분 높이를 차지하므로, 겹침 판단과 그리는 높이를 같은 길이로 맞춘다(글자가 다음 블록 위로 넘치지 않게).
// w = 오른쪽에 비어 있는 칸까지 넓힌 칸 수
export const MIN = 30;
export function lanes(list, min = MIN) {
  const items = list.map((e) => { const [s, en] = span(e); return { e, s, en: Math.max(en, s + min) }; })
    .sort((a, b) => a.s - b.s || b.en - a.en);
  const out = [];
  let group = [], end = -1;
  const flush = () => {
    const n = group.reduce((m, x) => Math.max(m, x.l + 1), 1);
    for (const x of group) {
      let w = 1;
      while (x.l + w < n && !group.some((o) => o !== x && o.l === x.l + w && o.s < x.en && o.en > x.s)) w++;
      x.n = n; x.w = w; out.push(x);
    }
    group = [];
  };
  for (const it of items) {
    if (group.length && it.s >= end) { flush(); end = -1; }
    const used = new Set(group.filter((x) => x.en > it.s).map((x) => x.l));
    let l = 0; while (used.has(l)) l++;
    it.l = l; group.push(it); end = Math.max(end, it.en);
  }
  flush();
  return out;
}

// 그릴 시간 범위: 적어도 08–22시, 일정이 넘치면 넓힌다(정시로 맞춤, 자정 넘어가는 건 24시까지만)
export function range(days) {
  let a = 8 * 60, b = 22 * 60;
  for (const d of days) for (const e of d.events) {
    const sp = span(e); if (!sp) continue;
    a = Math.min(a, Math.floor(sp[0] / 60) * 60); b = Math.max(b, Math.ceil(Math.min(sp[1], 1440) / 60) * 60);
  }
  return [a, Math.min(b, 1440)];
}

async function get(url) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (r.status === 401 || r.status === 503) return { locked: true };
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// ISO 주차(월요일 시작). 2026-12-24 → 52
export function isoWeek(date) {
  const d = new Date(date + 'T00:00:00Z'), wd = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wd + 3);
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - y) / 864e5 - 3 + ((y.getUTCDay() + 6) % 7)) / 7);
}
// 보드에 쓸 짧은 이름: [태그]·(괄호)·콜론 뒤·화살표 뒤를 뺀다. 전체 이름은 마우스를 올리면 보인다.
export function label(t) {
  let x = String(t || '').replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)?/g, ' ');
  x = x.split(/\s*[:：→]/)[0].replace(/\s+/g, ' ').trim();
  return x || String(t || '').trim();
}
const shortHM = (s) => (s ? s.replace(/^0/, '').replace(/:00$/, '') : '');

const addDays = (date, n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const monday = (date) => addDays(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7));
// 이번 주에서 몇 주 떨어졌는지 → 이름
export function weekName(mon, thisMon) {
  const n = Math.round((new Date(mon + 'T00:00:00Z') - new Date(thisMon + 'T00:00:00Z')) / (7 * 864e5));
  return n === 0 ? '이번 주' : n === 1 ? '다음 주' : n === -1 ? '지난주' : n > 0 ? `${n}주 뒤` : `${-n}주 전`;
}
const mdRange = (mon) => { const f = dayLabel(mon), t = dayLabel(addDays(mon, 6)); return `${f.m}.${f.d} – ${t.m}.${t.d}`; };

function block(it, a, past, ki) {
  const { e, s, en, l, n, w = 1 } = it, c = cat(e), k = e.kind || '';
  const style = `--t:${(s - a) / 60};--d:${(en - s) / 60};--l:${l};--n:${n};--w:${w};--i:${ki}`;
  const narrow = n / w >= 3;
  const cls = ['wk-ev', 'c-' + c, k === 'study' ? 'self' : '', k === 'plan' ? 'plan' : '', k === 'box' ? 'box' : '', past ? 'past' : '', en - s <= 45 ? 'tiny' : '', narrow ? 'narrow' : ''].filter(Boolean).join(' ');
  const time = `${shortHM(e.start)}${e.end ? '–' + shortHM(e.end) : ''}`;
  return `<div class="${cls}" style="${style}" title="${esc(time + ' ' + e.title)}"><b>${esc(label(e.title))}</b><span class="num">${esc(time)}</span></div>`;
}
// 띠 이름이 위에 놓인 블록에 가려지면 이름을 숨긴다(반쯤 잘린 글자가 남지 않게)
function band(e, a, past, others) {
  const [s, en] = span(e);
  const hid = others.some((o) => { const [os, oe] = span(o); return os < s + 30 && oe > s; });
  return `<div class="wk-band${past ? ' past' : ''}${hid ? ' nolab' : ''}" style="--t:${(s - a) / 60};--d:${(Math.min(en, 1440) - s) / 60}"><span>${esc(e.title)}</span><span class="num">${esc(shortHM(e.start))}–${esc(shortHM(e.end))}</span></div>`;
}

export function renderWeek(el, data, nowMs, open = false) {
  if (!data) { el.innerHTML = '<div class="bf-empty"><p class="bf-big">불러오는 중</p></div>'; return; }
  if (data.locked) { el.innerHTML = `<div class="bf-empty"><p class="bf-big">잠겨 있어요</p><p>이 기기에서 코드를 다시 넣어 주세요.</p><a class="bf-btn" href="/lock?next=${encodeURIComponent('/decide/ws?v=week')}">코드 입력</a></div>`; return; }
  if (data.error) { el.innerHTML = '<div class="bf-empty"><p class="bf-big">불러오지 못했어요</p><p>인터넷 연결을 확인하세요.</p><button class="bf-btn" type="button" data-act="week-retry">다시</button></div>'; return; }
  const days = data.days || [];
  const today = kstDate(nowMs), nowMin = toMin(kstHM(nowMs));
  const [a, b] = range(days);
  const rows = (b - a) / 60;
  const seen = new Set();
  let ki = 0;

  const heads = days.map((d) => {
    const L = dayLabel(d.date), isT = d.date === today;
    // 하이파이(2026-12-24): 요일 머리에 그날의 과목 구성 막대(06–24시)를 얇게 붙인다
    const mix = breakdown(d.events, 6 * 60, 24 * 60).filter((x) => x.k !== 'free');
    const tot = mix.reduce((a2, x) => a2 + x.min, 0);
    const bar = tot ? `<span class="wk-mix">${mix.map((x) => `<i class="c-${x.k}" style="flex:${x.min}"></i>`).join('')}<i class="c-free" style="flex:${1080 - tot}"></i></span>` : '<span class="wk-mix"><i class="c-free" style="flex:1"></i></span>';
    const bx = isT ? ` role="button" tabindex="0" data-act="box" data-d="${d.date}" aria-label="오늘 문제집 배치(Daily-boxing) 열기"` : '';
    return `<div class="wk-dh${isT ? ' today' : ''}${d.date < today ? ' gone' : ''}${L.wd === 0 || L.wd === 6 ? ' we' : ''}"${bx}><span class="w">${isT ? '오늘' : L.w}${isT ? '<i class="wk-boxdot" aria-hidden="true"></i>' : ''}</span><span class="d num">${L.d}</span>${bar}</div>`;
  }).join('');
  const allday = days.map((d) => {
    const list = d.events.filter((e) => !span(e));
    list.forEach((e) => seen.add(cat(e)));
    return `<div class="wk-ad">${list.map((e) => `<span class="wk-chip c-${cat(e)}${d.date < today ? ' past' : ''}" title="${esc(e.title)}">${esc(e.title)}</span>`).join('')}</div>`;
  }).join('');
  const hasAllday = days.some((d) => d.events.some((e) => !span(e)));

  const cols = days.map((d) => {
    const isT = d.date === today, gone = d.date < today;
    const timed = d.events.filter((e) => span(e));
    timed.forEach((e) => seen.add(cat(e)));
    const pastOf = (e) => gone || (isT && span(e)[1] <= nowMin);
    const fg = timed.filter((e) => !isBand(e));
    const bands = timed.filter(isBand).map((e) => band(e, a, pastOf(e), fg)).join('');
    const evs = lanes(fg).map((it) => block(it, a, pastOf(it.e), ki++)).join('');
    const now = isT && nowMin >= a && nowMin <= b ? `<i class="wk-now" style="--t:${(nowMin - a) / 60}"><em class="num">${hm(nowMin)}</em></i>` : '';
    return `<div class="wk-col${isT ? ' today' : ''}${gone ? ' gone' : ''}">${bands}${evs}${now}</div>`;
  }).join('');

  const hours = [];
  for (let m = a; m < b; m += 60) hours.push(`<span style="--t:${(m - a) / 60}">${String(m / 60).padStart(2, '0')}</span>`);

  const f = dayLabel(data.from || days[0]?.date), t = dayLabel(data.to || days[days.length - 1]?.date);
  const n = days.reduce((s, d) => s + d.events.length, 0);
  const order = ['school', 'math', 'kor', 'chem', 'meet', 'hot', 'etc'].filter((c) => seen.has(c));
  const legend = `<div class="wk-legend">${order.map((c) => `<span><i class="wk-sw c-${c}"></i>${CATS[c]}</span>`).join('')}<span><i class="wk-sw self"></i>자습</span></div>`;

  // 폰(2026-12-24): 7칸 시간표는 너무 좁아 겹침이 읽히지 않는다 → 요일별 목록으로 보여 준다(CSS가 폭에 따라 하나만 보임)
  const list = `<div class="wk-list">${days.map((d) => {
    const L = dayLabel(d.date), isT = d.date === today, gone = d.date < today;
    const mix = breakdown(d.events, 6 * 60, 24 * 60).filter((x) => x.k !== 'free');
    const tot = mix.reduce((a2, x) => a2 + x.min, 0);
    const bar = `<span class="wk-mix">${mix.map((x) => `<i class="c-${x.k}" style="flex:${x.min}"></i>`).join('')}<i class="c-free" style="flex:${Math.max(1, 1080 - tot)}"></i></span>`;
    const rowsHtml = d.events.length ? d.events.map((e) => {
      const sp = span(e), c = cat(e), k = e.kind || '';
      const past = gone || (isT && sp && sp[1] <= nowMin), on = isT && sp && sp[0] <= nowMin && nowMin < sp[1];
      const time = sp ? `${shortHM(e.start)}${e.end ? '–' + shortHM(e.end) : ''}` : '종일';
      return `<li class="wl-ev c-${c}${k === 'study' ? ' self' : ''}${k === 'plan' ? ' plan' : ''}${k === 'box' ? ' box' : ''}${isBand(e) ? ' band' : ''}${past ? ' past' : ''}${on ? ' on' : ''}"><span class="t num">${esc(time)}</span><i></i><span class="n" title="${esc(e.title)}">${esc(label(e.title))}</span></li>`;
    }).join('') : '<li class="wl-none">일정 없음</li>';
    const bx = isT ? ` role="button" tabindex="0" data-act="box" data-d="${d.date}" aria-label="오늘 문제집 배치(Daily-boxing) 열기"` : '';
    return `<section class="wl-day${isT ? ' today' : ''}${gone ? ' gone' : ''}"><header${bx}><b class="num">${L.d}</b><span>${isT ? '오늘' : L.w + '요일'}</span>${isT ? '<span class="wl-box">Daily-boxing</span>' : ''}${bar}</header><ol>${rowsHtml}</ol></section>`;
  }).join('')}</div>`;

  const from = data.from || days[0]?.date, thisMon = monday(today), name = weekName(from, thisMon);
  const pick = open ? `<div class="wk-pick" id="wkPick" role="group" aria-label="주 고르기">${Array.from({ length: 8 }, (_, i) => addDays(from, (i - 2) * 7)).map((m) =>
    `<button type="button" data-act="week-set" data-w="${m}"${m === from ? ' aria-current="true"' : ''}><span>${weekName(m, thisMon)}</span><b class="num">${mdRange(m)}</b></button>`).join('')}</div>` : '';

  el.innerHTML = `<div class="wk" style="--rows:${rows}">
    <div class="wk-top"><div><div class="wk-side"><div class="bf-kick">${name} · ${isoWeek(from)}주차</div>${from === thisMon ? '' : `<button type="button" class="wk-back" data-act="week-set" data-w="${thisMon}">이번 주로</button>`}</div><h2 class="wk-h"><button type="button" data-act="week-pick" aria-expanded="${open}"${open ? ' aria-controls="wkPick"' : ''} aria-label="${name} ${mdRange(from)}, 주 바꾸기">${f.m}.${f.d} <span>– ${t.m}.${t.d}</span><i class="wk-caret" aria-hidden="true"></i></button></h2></div><div class="wk-cnt num">${n}<span>개 일정</span></div></div>
    ${pick}
    ${from > thisMon ? '<p class="wk-note">일정은 아침마다 가까운 며칠만 채워져요. 먼 날짜는 비어 보일 수 있어요.</p>' : ''}
    <div class="wk-board">
      <div class="wk-sticky"><div class="wk-row"><div class="wk-gut"></div>${heads}</div>${hasAllday ? `<div class="wk-row wk-adrow"><div class="wk-gut"><span>종일</span></div>${allday}</div>` : ''}</div>
      <div class="wk-row wk-body"><div class="wk-gut wk-hours">${hours.join('')}</div>${cols}</div>
    </div>
    ${list}
    ${legend}
  </div>`;
}

// 처음·돌아올 때(1분 넘었으면)·10분마다 다시 받는다. draw()는 1분마다(지금 선·흐림만 바뀜, 같으면 DOM을 다시 쓰지 않음)
// 한 시간 높이(--hh)는 슬라이드 높이에 맞춰 한 화면에 들어오게 하되 너무 작아지지 않게 한다(폰 34px, 넓은 화면 40px 아래로는 굴림)
export function mountWeek({ el, nowMs }) {
  let data = null, busy = false, last = 0, prev = '', intro = false;
  let view = null, open = false, seq = 0; // view = 고른 주의 월요일(null = 이번 주)
  const fit = () => {
    const wk = el.querySelector('.wk'); if (!wk) return;
    const body = el.querySelector('.wk-body'), rows = +getComputedStyle(wk).getPropertyValue('--rows') || 14;
    const top = body.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    const leg = el.querySelector('.wk-legend')?.offsetHeight || 0;
    const avail = el.clientHeight - top - leg - 34;
    const min = el.clientWidth < 520 ? 34 : 38; // 2026-12-24: 30분 블록에도 한 줄 글자가 들어가게(넘치면 보드가 아래로 굴러감)
    wk.style.setProperty('--hh', Math.max(min, Math.min(64, avail / rows)).toFixed(1) + 'px');
  };
  const draw = () => {
    const box = { innerHTML: '' };
    renderWeek(box, data, nowMs(), open);
    if (box.innerHTML === prev) return;
    const had = el.contains(document.activeElement) && document.activeElement !== el;
    prev = box.innerHTML; el.innerHTML = prev; fit();
    if (had) el.querySelector('[data-act="week-pick"]')?.focus({ preventScroll: true });
    // 폰 목록: 처음 그릴 때 오늘 칸이 맨 위에 오게 굴린다
    const td = el.querySelector('.wk-list .wl-day.today');
    if (td && td.offsetParent && !el.dataset.rolled) { el.dataset.rolled = '1'; el.scrollTop = td.offsetTop; }
    if (!intro && data && data.days) { intro = true; el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 1400); }
  };
  // 고른 주가 늦게 온 앞 답에 덮이지 않게 번호를 매긴다
  async function load(turn = false) {
    if (busy && !turn) return;
    const my = ++seq;
    busy = true; last = Date.now();
    const q = view || new URLSearchParams(location.search).get('date');
    let d;
    try { d = await get('/api/week' + (q ? `?date=${encodeURIComponent(q)}` : '')); }
    catch { d = !turn && data && !data.error ? data : { error: true }; }
    if (my !== seq) return;
    busy = false; data = d;
    if (turn) { el.scrollTop = 0; delete el.dataset.rolled; }
    draw();
  }
  const show = (mon) => { view = mon === monday(kstDate(nowMs())) ? null : mon; open = false; draw(); load(true); };
  draw();
  load();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(el);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 10 * 60e3);
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="week-retry"]')) { data = null; prev = ''; draw(); load(true); return; }
    if (e.target.closest('[data-act="week-pick"]')) { open = !open; draw(); return; }
    const wb = e.target.closest('[data-act="week-set"]');
    if (wb) { show(wb.dataset.w); return; }
    const bx = e.target.closest('[data-act="box"]');
    if (bx) openBox(bx.dataset.d, () => load());
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) { open = false; draw(); return; }
    const bx = e.target.closest && e.target.closest('[data-act="box"]'); if (bx && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBox(bx.dataset.d, () => load()); } });
  return { draw, load };
}

// 오늘 날짜를 누르면 Daily-boxing(2026-12-29, /decide/box)이 위에서 내려온다(사용자 요청). 닫으면 주간 보드를 다시 읽어 Confirm한 배치가 보이게 한다. 슬라이드 줄 밖(body)에 붙여
// 판 안에서 끌어도 WS가 옆으로 넘어가지 않는다. Confirm하면 그 안에서 구글 캘린더(Daily-boxing)로 넘어간다
export function openBox(date, onClose) {
  if (document.querySelector('.boxsheet')) return;
  const sh = document.createElement('div');
  sh.className = 'boxsheet';
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Daily-boxing');
  sh.innerHTML = `<iframe title="Daily-boxing" src="/decide/box?embed=1${date ? '&date=' + encodeURIComponent(date) : ''}"></iframe><button type="button" class="boxsheet-x" aria-label="닫기">닫기</button>`;
  document.body.appendChild(sh);
  const prevFocus = document.activeElement;
  requestAnimationFrame(() => sh.classList.add('on'));
  const close = () => {
    if (sh._closing) return; sh._closing = true;
    sh.classList.remove('on');
    removeEventListener('keydown', onKey);
    if (onClose) onClose();
    setTimeout(() => { sh.remove(); if (prevFocus && prevFocus.focus) prevFocus.focus(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  sh.querySelector('.boxsheet-x').addEventListener('click', close);
  sh.querySelector('.boxsheet-x').focus();
}
