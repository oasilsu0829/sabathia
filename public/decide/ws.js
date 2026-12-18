import { mountCity } from './city.js';
// 판단 · WS 화면. 데이터(sources.js: 15577·일정·장부·시험대비)를 엔진(engine/decide.js)으로 계산하고,
// 화면은 가로로 넘기는 슬라이드 7장(오늘 · Morning Brief · 이번 주 · NOW · TODAY · DEADLINES · PLANNER)으로 그린다(2026-12-17). 저장값은 읽기만 한다.
// 오늘·이번 주는 brief.js가 /api/today·/api/week(외부가 채우는 D1 briefs·gcal_events)를 읽어 그린다.
import { decide } from './engine/decide.js';
import { DEFAULT_SETTINGS } from './engine/config.js';
import { remainingOf, estimateOf } from './engine/planner.js';
import { fmtTime, fmtDur, toDateStr, addDays, daysBetween, weekdayOf, weekdayLabel, roundTo } from './engine/time.js';
import { buildState } from './sources.js';
import { mountBrief } from './brief.js';
import { mountNews } from './news.js';

// ---------- Icons ----------
const P = {
  chevron: '<path d="M6 9l6 6 6-6"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
const ic = (n, s = 16) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${P[n]}</svg>`;
document.querySelectorAll('[data-ic]').forEach((el) => (el.outerHTML = ic(el.dataset.ic)));

// ---------- 데이터 (기존 판단과 같은 방식) ----------
const LS = 'decide.v1';
const DEFAULT_EXAMS = [{ id: 'final-2026-2', name: '2학기 기말고사', date: '2026-12-10', subjects: [] }];
const json = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
function loadLocal() {
  const raw = json(LS) || {};
  const settings = { ...structuredClone(DEFAULT_SETTINGS), ...(raw.settings || {}) };
  settings.thresholds = { ...DEFAULT_SETTINGS.thresholds, ...(raw.settings?.thresholds || {}) };
  if (!raw.settings) settings.exams = structuredClone(DEFAULT_EXAMS);
  return { settings, ov: raw.ov || {}, log: raw.log || [] };
}
const q = new URLSearchParams(location.search);
const pinned = q.get('now') ? new Date(q.get('now')).getTime() : NaN;
const T0 = Date.now();
const nowMs = () => (Number.isFinite(pinned) ? pinned + (Date.now() - T0) : Date.now());
const MINMS = 60_000;

let events = null;
async function loadEvents() {
  try { events = window.SabathiaToday ? await SabathiaToday.events() : []; } catch { events = []; }
  render();
}

let R, META, TODAY, STATE;
function compute() {
  const now = nowMs();
  const today = toDateStr(now);
  const { state, meta } = buildState({
    plan: json('blockplanner.v1'),
    events: events || (json('sab.cache') || {}).events || [],
    projects: json('projects.v1'),
    examDoc: json('exam.v1'),
    local: loadLocal(),
    today,
  });
  META = meta;
  STATE = state;
  R = decide(state, now);
  TODAY = R.today;
}

// ---------- Helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dur = (m) => fmtDur(Math.max(0, Math.round(m)));
const r5 = (v) => Math.max(5, roundTo(v, 5));
const SUBJ_COLOR = { math: 'var(--math)', korean: 'var(--kor)', english: 'var(--eng)', science: 'var(--eng)', other: 'var(--school)' };
const taskOf = (id) => STATE.tasks.find((t) => t.id === id);
const ddayTxt = (d) => (d == null ? '' : d < 0 ? '지남' : d === 0 ? '오늘' : d === 1 ? '내일' : `D-${d}`);
const at = (date, hm) => { const [y, m, d] = date.split('-').map(Number); const [hh, mm] = hm.split(':').map(Number); return new Date(y, m - 1, d, hh, mm).getTime(); };
const blockOf = (t) => (t.date && t.start && t.end ? { start: at(t.date, t.start), end: at(t.date, t.end) <= at(t.date, t.start) ? at(t.date, t.end) + 86_400_000 : at(t.date, t.end) } : null);
const stateOf = (b, t) => (t.status === 'done' ? 'done' : b.end <= R.now ? 'past' : b.start <= R.now ? 'now' : 'next');
const dateLabel = (ds) => { const [, m, d] = ds.split('-').map(Number); return { m, d, w: weekdayLabel(weekdayOf(ds)) }; };

// 학원·학교 묶음 (일정 제목으로)
const GROUPS = [
  { id: 'baekin', name: '백인대장', sub: '수학', badge: '백', color: 'var(--math)', re: /백인대장|수평잡기|올림포스|합성함수|역함수|유리함수|무리함수|명제|절댓값|수학/ },
  { id: 'kor', name: '국어 학원', sub: '국어하기 좋은날', badge: '국', color: 'var(--kor)', re: /국좋|국어|봄봄|어문규정|풀이의 기틀/ },
  { id: 'eng', name: '영어 학원', sub: '일 저녁반', badge: '영', color: 'var(--eng)', re: /영어|능률보카|모고/ },
  { id: 'sci', name: '과학', sub: '', badge: '과', color: 'var(--eng)', re: /과학|박상현/ },
  { id: 'school', name: '학교', sub: '수행·보고서', badge: '학', color: 'var(--school)', re: /수행|보고서|심카|통합사회|한국사|스피치/ },
  { id: 'etc', name: '기타', sub: '', badge: '기', color: 'var(--ink4)', re: /.*/ },
];
const groupOfDeadline = (d) => (d.cat === 'school' || d.cat === 'report' ? GROUPS[4] : GROUPS.find((g) => g.re.test(d.title)));

// 마감별 판단: 엔진의 위험 목록 + 연결된 15577 블록
function judgeDeadline(d) {
  const linked = STATE.tasks.filter((t) => t.link === d.id || t.id === d.id);
  const hit = (list) => list.find((r) => r.task.id === d.id || r.task.link === d.id);
  const exp = hit(R.risks.exp), hi = hit(R.risks.highOnly);
  const rem = linked.reduce((s, t) => s + (t.status === 'done' ? 0 : remainingOf(t)), 0);
  const total = linked.reduce((s, t) => s + estimateOf(t), 0);
  const doneN = linked.filter((t) => t.status === 'done').length;
  const dday = daysBetween(TODAY, d.date);
  let status, note = null;
  if (exp) { status = 'risk'; note = `가능한 시간을 다 써도 마감 전 약 ${dur(r5(exp.exp))} 부족`; }
  else if (hi) { status = 'tight'; note = `오래 걸리면 마감 전 최대 약 ${dur(r5(hi.high))} 부족할 수 있음`; }
  else if (!linked.length && !d.estimateMin) { status = 'unknown'; note = '15577 블록 연결 또는 예상 시간이 없어 계산에서 빠짐'; }
  else status = 'ok';
  const urgency = status === 'risk' || dday < 0 ? 'risk' : dday <= 1 ? 'near' : status === 'tight' || dday <= 3 ? 'attention' : 'calm';
  return { status, note, urgency, dday, linked, rem, total, doneN };
}

// ---------- UI state ----------
const ids = ['brief', 'news', 'week', 'now', 'today', 'dl', 'pl'];
const NAMES = { brief: '오늘', news: 'Morning Brief', week: '이번 주', now: 'NOW', today: 'TODAY', dl: 'DEADLINES', pl: 'PLANNER' };
const S = { selBlock: null, sort: 'group', open: {} };

const prevW = {};
const bar = (p, key, c) => `<div class="track" style="--c:${c}"><i class="fill" data-k="${key}" data-p="${clamp(p, 0, 100)}" style="width:${prevW[key] ?? 0}%"></i></div>`;
const RAIL = { calm: 'var(--line2)', attention: 'var(--ink3)', near: 'var(--ink)', risk: 'var(--hot)' };
const DUE = { calm: ['rgba(241,240,236,.07)', 'var(--ink3)'], attention: ['rgba(241,240,236,.18)', 'var(--ink)'], near: ['var(--ink)', 'var(--bg)'], risk: ['var(--hot)', '#111'] };

// 오늘 15577 블록
const todayBlocks = () =>
  STATE.tasks.filter((t) => t.source === 'plan' && t.date === TODAY && t.start).map((t) => ({ t, ...blockOf(t) })).sort((a, b) => a.start - b.start);

// ---------- NOW ----------
function judgeBanner() {
  const c = R.card;
  const warn = ['deadline', 'delay', 'caution'].includes(c.type);
  const d = R.delay;
  const delayLine = d && d.per ? (d.severity === 'none' ? `${STATE.settings.delayMin}분 미뤄도 큰 영향 없음` : d.severity === 'low' ? `${STATE.settings.delayMin}분 미루면 오래 걸릴 때 영향` : `${STATE.settings.delayMin}분 미루면 영향 있음`) : null;
  return `<div class="judge${warn ? ' hot' : ''}">
    <div class="judge-k"><span>${esc(c.eyebrow)}</span>${S.selBlock ? '<button data-act="follow">판단 따르기</button>' : ''}</div>
    <div class="judge-t">${esc(c.title)}</div>
    <div class="judge-m">${esc(c.message)}</div>
    ${delayLine ? `<div class="judge-d${d.severity === 'high' || d.severity === 'medium' ? ' warn' : ''}"><i></i>${esc(delayLine)}</div>` : ''}
  </div>`;
}
function taskCard(t, on) {
  const rem = remainingOf(t), est = estimateOf(t);
  const p = t.status === 'done' ? 100 : est ? ((est - rem) / est) * 100 : 0;
  return `<a class="hw${t.status === 'done' ? ' complete' : ''}" role="radio" aria-checked="${on}" href="/plan/" data-task="${esc(t.id)}" style="text-decoration:none">
    <span class="hw-head"><span class="radio"></span><span class="hw-title">${esc(t.title)}</span></span>
    ${t.deadline ? `<span class="hw-note">마감 ${ddayTxt(daysBetween(TODAY, t.deadline))}${t.deadlineTime ? ' ' + esc(t.deadlineTime) : ''}</span>` : ''}
    ${bar(p, 'now-' + t.id, SUBJ_COLOR[t.subject])}
    <span class="hw-sub"><span class="num"><b>${Math.round(p)}</b>%</span><span>남은 ${dur(rem)}</span></span>
  </a>`;
}
// 배경: Unsplash 사진 한 장(bg.webp, ran liwen). 주소 끝 #city 를 붙이면 예전 도시 24시간 사진(city.js)
if (/city/.test(location.hash)) mountCity(document.getElementById('city'),nowMs);
else {
  const bg = new Image();
  bg.className = 'ws-bg'; bg.alt = ''; bg.draggable = false; bg.decoding = 'async';
  bg.src = new URL('./bg.webp', import.meta.url).href;
  document.getElementById('city').replaceWith(bg);
}

// Remainbar: 취침 전 다른 공부에 쓸 예상 시간 = 남은 가용 시간 - 오늘 남은 15577 블록 - 블록 밖에 더 필요한 숙제(엔진 배치)
function remainOf() {
  const t = R.today_, n = R.now, avail = R.sleeping ? 0 : t.freeMin;
  const blockRem = todayBlocks()
    .filter((b) => b.t.status !== 'done' && b.end > n && b.start < t.end)
    .reduce((s, b) => s + (Math.min(b.end, t.end) - Math.max(b.start, n)) / MINMS, 0);
  const planned = Math.min(avail, blockRem);
  const extra = Math.min(avail - planned, Math.max(0, t.work.exp - planned));
  return { avail, planned, extra, remain: Math.max(0, avail - planned - extra) };
}

function renderNow() {
  const bt = document.getElementById('briefTitle');
  bt.textContent = R.card.title;
  // 긴 제목은 글자를 줄인다: 10자까지 그대로, 길수록 작게
  bt.style.setProperty('--fit', String(Math.max(0.5, Math.min(1, 10 / Math.max(10, [...bt.textContent].length * 0.82)))));
  document.getElementById('briefDetail').textContent = R.card.message;
  document.getElementById('briefRemain').textContent = `다른 공부에 쓸 시간 · 약 ${dur(Math.floor(remainOf().remain))}`;
  const box = document.getElementById('b-now'), link = document.getElementById('nowLink');
  const n = R.now, blocks = todayBlocks();
  const sel = S.selBlock && blocks.find((b) => b.t.id === S.selBlock);
  const cardTask = R.card.taskId ? taskOf(R.card.taskId) : null;
  const cur = sel || blocks.find((b) => b.start <= n && n < b.end) || (cardTask && blockOf(cardTask) && cardTask.date === TODAY ? { t: cardTask, ...blockOf(cardTask) } : null) || blocks.find((b) => b.start > n);
  const next = blocks.find((b) => b.start > (cur ? cur.start : n));
  const nextRow = next ? `<button class="next-row" data-act="selblock" data-id="${esc(next.t.id)}" style="--c:${SUBJ_COLOR[next.t.subject]}"><span class="k">NEXT</span><span class="sw"></span><b>${esc(next.t.title)}</b><span class="num">${fmtTime(next.start)}</span><span class="arr">${ic('arrow', 15)}</span></button>` : '';
  if (cur) {
    const st = stateOf(cur, cur.t), len = (cur.end - cur.start) / MINMS, el = clamp((n - cur.start) / MINMS, 0, len);
    const pill = st === 'now' ? '<span class="pill live"><i></i>Live · 지금</span>' : st === 'done' ? `<span class="pill done">${ic('check', 12)}완료</span>` : st === 'past' ? '<span class="pill">지난 블록</span>' : '<span class="pill">Next · 다음 예정</span>';
    const big = st === 'now' ? { v: Math.ceil(len - el), k: 'MIN LEFT', s: '남음' } : st === 'next' ? { v: Math.round((cur.start - n) / MINMS), k: 'MIN TO GO', s: '후 시작' } : { v: '—', k: 'ENDED', s: '블록 종료' };
    const pips = Array.from({ length: Math.ceil(len / 15) }, (_, i) => {
      const f = clamp((el - i * 15) / Math.min(15, len - i * 15), 0, 1) * 100;
      return `<span class="pip"><i data-k="pip-${i}" data-p="${f}" style="width:${prevW['pip-' + i] ?? 0}%"></i></span>`;
    }).join('');
    const list = [cur.t, ...(cardTask && cardTask.id !== cur.t.id ? [cardTask] : [])];
    box.innerHTML = `
      <div class="now-top">${pill}<span class="now-time num">${fmtTime(cur.start)}–${fmtTime(cur.end)}</span><span class="now-plan num">PLAN ${dur(len)}</span></div>
      <div class="now-hero"><h2 class="now-title${cur.t.title.length > 8 ? ' sm' : ''}">${esc(cur.t.title)}</h2>
        <div class="now-left"><span class="big num">${big.v}</span><span class="cap"><b>${big.k}</b>${big.s}</span></div></div>
      <div class="pips"><span class="lbl">15′ × ${Math.ceil(len / 15)}</span>${pips}</div>
      ${judgeBanner()}
      <div class="sec-label"><span class="kr">${list.length > 1 ? '이 블록 · 판단이 고른 작업' : '이 블록'}</span><span>[${String(list.length).padStart(2, '0')}]</span></div>
      <div class="hw-list">${list.map((t, i) => taskCard(t, i === 0)).join('')}</div>
      <div class="now-actions"><a class="btn-primary" href="/plan/" style="text-decoration:none">${ic('play', 15)}15577에서 시작·완료<small>${esc(cur.t.title)}</small></a></div>
      ${nextRow}`;
    link.innerHTML = `${ic('link', 12)}15577 ${fmtTime(cur.start)}`;
  } else {
    box.innerHTML = `
      <div class="now-top"><span class="pill">${esc(R.card.eyebrow)}</span><span class="now-time num">${fmtTime(n)}</span></div>
      <div class="now-hero"><h2 class="now-title sm">${esc(R.card.title)}</h2></div>
      ${judgeBanner()}
      ${cardTask ? `<div class="sec-label"><span class="kr">판단이 고른 작업</span><span>[01]</span></div><div class="hw-list">${taskCard(cardTask, true)}</div>` : ''}
      <div class="now-actions"><a class="btn-primary" href="/plan/" style="text-decoration:none">${ic('play', 15)}15577 열기<small>블록 추가·시작</small></a></div>
      ${nextRow}`;
    link.innerHTML = `${ic('link', 12)}${esc(R.card.eyebrow)}`;
  }
  document.getElementById('clock').textContent = fmtTime(nowMs());
}

// ---------- TODAY (Remainbar) ----------
function renderToday() {
  const d = remainOf();
  document.getElementById('b-today').innerHTML = `
    <div class="td-head"><span class="td-big num">${dur(Math.floor(d.remain))}</span>
      <span class="td-cap">다른 공부에 쓸 예상 시간<br>취침 ${fmtTime(R.today_.end)}까지</span></div>
    <progress class="remain-bar" aria-label="남은 가용 시간 중 다른 공부에 쓸 시간" max="${Math.max(1, Math.round(d.avail))}" value="${Math.round(d.remain)}"></progress>
    <div class="legend"><span>남은 가용 시간 <b class="num">${dur(d.avail)}</b></span><span>예정된 공부 <b class="num">${dur(d.planned)}</b></span><span>추가로 필요한 숙제 약 <b class="num">${dur(d.extra)}</b></span></div>`;
}

// ---------- DEADLINES ----------
function dlRow(d, tag) {
  const j = judgeDeadline(d), [dbg, dfg] = DUE[j.urgency];
  const p = j.total ? ((j.total - j.rem) / j.total) * 100 : 0;
  const note = j.note ? `<div class="dl-note ${j.status === 'risk' ? 'risk' : 'watch'}"><i></i>${esc(j.note)}</div>` : '';
  const { m, d: dd, w } = dateLabel(d.date);
  return `<a class="dl-row lv-${j.urgency}" href="/schedule/" style="text-decoration:none;color:inherit;--rail:${RAIL[j.urgency]};--dbg:${dbg};--dfg:${dfg}">
    <span class="rail"></span>
    <div style="min-width:0">${tag ? `<div class="dl-tag">${esc(tag)}</div>` : ''}<div class="dl-title">${esc(d.title)}</div>${note}</div>
    <div class="dl-prog">${bar(p, 'dl-' + d.id, 'var(--ink)')}<span class="dl-count num"><span>${j.linked.length ? `블록 <b>${j.doneN}</b> / ${j.linked.length}` : d.estimateMin ? `예상 ${dur(d.estimateMin)}` : '시간 미정'}</span><span>${Math.round(p)}%</span></span></div>
    <div class="dl-due"><span class="due-chip">${ddayTxt(j.dday)}</span><span class="due-date">${m}/${dd} ${w}${d.time ? ' ' + esc(d.time) : ''}</span></div>
    <div class="dl-est">${j.rem ? `약 ${dur(r5(j.rem))}` : j.status === 'unknown' ? '—' : '0분'}<small>${j.linked.length ? '15577 남은 시간' : j.status === 'unknown' ? '연결 필요' : '예상'}</small></div>
  </a>`;
}
function renderDl() {
  const list = META.deadlines.filter((d) => d.date <= addDays(TODAY, 21));
  let html = '';
  if (!list.length) html = `<p class="empty-hero">${events == null ? '일정 불러오는 중…' : '21일 안에 마감이 없어요.'}</p>`;
  else if (S.sort === 'group') {
    for (const g of GROUPS) {
      const ds = list.filter((d) => groupOfDeadline(d).id === g.id);
      if (!ds.length) continue;
      const js = ds.map(judgeDeadline);
      const rem = js.reduce((s, j) => s + j.rem, 0), unknown = js.filter((j) => j.status === 'unknown').length;
      const soon = Math.min(...js.map((j) => j.dday));
      const flag = js.some((j) => j.status === 'risk') ? '<span class="warn">마감 위험</span>' : js.some((j) => j.status === 'tight') ? '빠듯할 수 있음' : unknown ? `시간 미정 ${unknown}개` : '';
      if (S.open[g.id] == null) S.open[g.id] = true;
      html += `<div class="grp${S.open[g.id] ? ' open' : ''}" style="--c:${g.color}">
        <button class="grp-h" data-act="group" data-id="${g.id}" aria-expanded="${!!S.open[g.id]}">
          <span class="badge">${g.badge}</span>
          <span><div class="grp-name">${g.name}${g.sub ? `<em> · ${g.sub}</em>` : ''}</div>
          <div class="grp-meta">마감 ${ds.length}개${rem ? ` · 약 ${dur(r5(rem))}` : ''} · 가장 빠른 마감 ${ddayTxt(soon)}${flag ? ' · ' + flag : ''}</div></span>
          <span class="grp-right"><span class="chev">${ic('chevron', 18)}</span></span>
        </button>
        <div class="grp-b"><div><div class="grp-items">${ds.map((d) => dlRow(d)).join('')}</div></div></div></div>`;
    }
  } else {
    html = `<div class="grp open"><div class="grp-items">${list.map((d) => dlRow(d, groupOfDeadline(d).name)).join('')}</div></div>`;
  }
  html += `<div class="dl-legend"><span><i style="background:${RAIL.calm}"></i>여유</span><span><i style="background:${RAIL.attention}"></i>주의</span><span><i style="background:${RAIL.near}"></i>임박</span><span class="sep"></span><span><i style="background:var(--red)"></i>마감 전 끝내기 어려움</span></div>`;
  document.getElementById('b-dl').innerHTML = html;
  document.querySelectorAll('[data-act="sort"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === S.sort)));
}

// ---------- PLANNER ----------
function renderPl() {
  const n = R.now, blocks = todayBlocks();
  const busy = (R.days[0]?.busy || []).filter((b) => b.end > (blocks[0]?.start ?? n) - 30 * MINMS && b.start < R.today_.end);
  const order = new Map(R.timelineToday.map((p, i) => [p.taskId, i]));
  const items = [...busy.map((b) => ({ ...b, fixed: true })), ...blocks].sort((a, b) => a.start - b.start);
  const rows = items.map((x) => {
    const len = (x.end - x.start) / MINMS;
    if (x.fixed) return `<div class="pl-row fixed small" style="--c:var(--ink4)"><span class="pl-time num">${fmtTime(x.start)}</span><span class="pl-rail"><i></i></span><span class="pl-card"><span class="pl-title">${esc(x.label)} · ${dur(len)}</span></span></div>`;
    const st = stateOf(x, x.t), map = { done: 'done', past: 'done', now: 'now', next: 'next' }[st];
    const pill = st === 'now' ? '<span class="pill live"><i></i>Now</span>' : st === 'done' ? `<span class="pill done">${ic('check', 11)}Done</span>` : st === 'past' ? '<span class="pill">미완료</span>' : '';
    const nowbar = st === 'now' ? `<span class="pl-nowbar"><i data-k="pl-nb" data-p="${((n - x.start) / (x.end - x.start)) * 100}" style="width:${prevW['pl-nb'] ?? 0}%"></i></span>` : '';
    const rec = order.has(x.t.id) ? `엔진 순서 ${order.get(x.t.id) + 1}` : st === 'done' ? '완료' : '';
    const sel = S.selBlock === x.t.id;
    return `<button class="pl-row st-${map}${sel ? ' sel' : ''}" data-act="pledit" aria-label="15577에서 ${esc(x.t.title)} 편집" data-id="${esc(x.t.id)}" style="--c:${SUBJ_COLOR[x.t.subject]};--h:${Math.max(64, len * 1.35)}px">
      <span class="pl-time num">${fmtTime(x.start)}<small>${fmtTime(x.end)}</small></span><span class="pl-rail"><i></i></span>
      <span class="pl-card"><span class="pl-title">${esc(x.t.title)}${pill}</span><span class="pl-sub">${dur(len)} · ${esc(x.t.lite || '')}${remainingOf(x.t) !== estimateOf(x.t) && x.t.status !== 'done' ? ` · 남은 ${dur(remainingOf(x.t))}` : ''}${rec ? ' · ' + rec : ''}</span>${nowbar}</span>
    </button>`;
  });
  rows.push(`<div class="pl-row fixed small" style="--c:var(--ink)"><span class="pl-time num">${fmtTime(R.today_.end)}</span><span class="pl-rail"><i></i></span><span class="pl-card"><span class="pl-title">취침</span></span></div>`);
  const unplaced = R.timelineToday.filter((p) => !blocks.some((b) => b.t.id === p.taskId));
  const detail = `<div class="pl-detail-card">
    <div class="pd-k">엔진이 오늘 넣은 순서</div>
    <div class="pd-t">${R.timelineToday.length ? `${R.timelineToday.length}개` : '없음'}</div>
    <div class="pd-m num">15577 블록 ${blocks.length}개 · 일정 ${META.counts.events}개</div>
    <div class="sec-label"><span class="kr">추천 순서</span><span>[${String(R.timelineToday.length).padStart(2, '0')}]</span></div>
    ${R.timelineToday.slice(0, 8).map((p) => `<div class="pd-task"><span class="t">${esc(p.task.title)}</span><span class="a"><span class="num">${fmtTime(p.start)}–${fmtTime(p.end)}</span><span>${dur((p.end - p.start) / MINMS)}</span></span>${p.task.deadline ? `<span class="n">마감 ${ddayTxt(daysBetween(TODAY, p.task.deadline))}</span>` : ''}</div>`).join('')}
    ${unplaced.length ? `<div class="pd-slack">블록 없이 빈 시간에 넣은 작업 ${unplaced.length}개</div>` : ''}
  </div>`;
  document.getElementById('pl-sum').innerHTML = blocks.length || busy.length ? rows.join('') : '<p class="empty-hero">오늘 15577 블록이 없어요. <button data-act="pledit" style="color:inherit;text-decoration:underline">15577 열기</button></p>';
  document.getElementById('pl-side').innerHTML = detail;
}

// ---------- PLANNER 슬라이드 안의 15577 ----------
// 평소엔 요약. 블록을 누르면 슬라이드 안에서 /plan/?embed=1 의 그 블록 편집 시트를 연다('15577 편집'은 그날 화면).
// 같은 주소라 15577 기록(blockplanner.v1)이 하나이고, 저장하면 storage 이벤트로 WS가 바로 다시 계산한다. 여는 동안은 넘기기를 잠근다
let plFramed = false;
function plFrame(show, blockId) {
  const box = document.getElementById('pl-frame');
  const id = blockId ? String(blockId).replace(/^p:/, '') : '';
  if (show) {
    let f = box.querySelector('iframe');
    if (!f) {
      f = document.createElement('iframe');
      f.title = '15577 플래너';
      f.src = '/plan/?embed=1' + (id ? '&edit=' + encodeURIComponent(id) : '');
      box.append(f);
    } else if (id) {
      f.contentWindow?.postMessage({ sab: 'plan-edit', id }, location.origin);
    }
  }
  plFramed = show;
  box.hidden = !show;
  document.getElementById('pl-sum').hidden = show;
  document.getElementById('b-pl').classList.toggle('framed', show);
  rail.classList.toggle('locked', show);
  const btn = document.getElementById('plEdit');
  btn.textContent = show ? '요약으로' : '15577 편집';
  btn.setAttribute('aria-pressed', String(show));
}
function plOpen(blockId) { go(ids.indexOf('pl')); plFrame(true, blockId); }
function plClose() { plFrame(false); }

// ---------- 슬라이드 ----------
// 가로 줄(.rail)이 scroll-snap으로 한 장씩 멈춘다. 지금 슬라이드 = scrollLeft / (폭 + 간격) 반올림
const rail = document.getElementById('rail');
const slides = ids.map((id) => document.getElementById('w-' + id));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = () => slides[1].offsetLeft - slides[0].offsetLeft || 1;
const readIdx = () => clamp(Math.round(rail.scrollLeft / step()), 0, ids.length - 1);
let cur = 0, target = null, targetT;
function setCur(i) {
  if (i === cur) return;
  cur = i;
  slides.forEach((el, k) => el.classList.toggle('cur', k === i));
  updatePips();
}
// 주소에 ?v=brief|news|week|now|today|dl|pl. 넘길 때는 replaceState, 위치 표시를 누를 때만 pushState. 해시(#city·#noboot)는 그대로 둔다
function setUrl(push) {
  const u = new URL(location.href);
  if (!push && u.searchParams.get('v') === ids[cur]) return;
  u.searchParams.set('v', ids[cur]);
  history[push ? 'pushState' : 'replaceState'](history.state, '', u.pathname + u.search + u.hash);
}
function go(i, { push = false, instant = false } = {}) {
  i = clamp(i, 0, ids.length - 1);
  if (rail.classList.contains('locked') && i !== cur) { toast('15577 편집을 닫아야 넘길 수 있어요'); return; }
  target = i; clearTimeout(targetT); targetT = setTimeout(() => { target = null; }, 900);
  rail.scrollTo({ left: i * step(), behavior: instant || still() ? 'auto' : 'smooth' });
  setCur(i); setUrl(push);
}
let settleT;
rail.addEventListener('scroll', () => {
  const i = readIdx();
  if (target != null) { if (i !== target) return; target = null; }
  setCur(i);
  clearTimeout(settleT); settleT = setTimeout(() => setUrl(false), 140);
}, { passive: true });
addEventListener('popstate', () => {
  const i = ids.indexOf(new URL(location.href).searchParams.get('v'));
  if (i >= 0 && i !== cur) { if (plFramed) plClose(); go(i); }
});

// 위치 표시: 막대 6개(지금 것만 길고 밝게) + 이름, DEADLINES 마감 위험 수는 빨간 숫자
const pipsEl = document.getElementById('pips');
pipsEl.innerHTML = ids.map((id, i) => `<button class="pip-b" data-act="pip" data-i="${i}" aria-current="${i === cur}"><span class="bar"></span><span class="n">${NAMES[id]}</span><span class="bd num"></span></button>`).join('');
function updatePips() {
  const badge = { dl: R ? R.risks.exp.length : 0 };
  pipsEl.querySelectorAll('.pip-b').forEach((b, i) => {
    const id = ids[i], n = badge[id] || 0;
    b.setAttribute('aria-current', String(i === cur));
    b.setAttribute('aria-label', `${NAMES[id]}${n ? ` · 마감 위험 ${n}개` : ''}`);
    b.querySelector('.bd').textContent = n ? String(n) : '';
  });
}

// Morning Brief 슬라이드에서는 휠·←/→ 가 카드를 먼저 넘기고, 끝 카드에서 옆 슬라이드로
let newsUi = null;
const newsStep = (dir) => ids[cur] === 'news' && !!newsUi && newsUi.step(dir);

// 휠: 세로로 굴리면 슬라이드 안을 먼저 내리고, 더 내릴 게 없으면 옆 슬라이드로(한 번에 한 장)
let wAcc = 0, wLast = 0, wBusy = 0, wInner = 0;
rail.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const now = performance.now(), box = e.target.closest('.mb-slide, .wb');
  const can = box && (e.deltaY > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0);
  if (can) { wInner = now; return; }
  e.preventDefault();
  if (rail.classList.contains('locked')) return;
  if (now - wInner < 300) { wInner = now; return; } // 안쪽 스크롤 끝에 닿은 관성으로는 넘기지 않는다
  if (now - wLast > 250) wAcc = 0;
  wLast = now; wAcc += e.deltaY;
  if (now < wBusy || Math.abs(wAcc) < 50) return;
  const dir = Math.sign(wAcc);
  if (!newsStep(dir)) go(cur + dir);
  wAcc = 0; wBusy = now + 450;
}, { passive: false });

// 터치: 처음 움직인 방향이 세로면 손을 뗄 때까지 가로 넘기기를 잠근다(세로 스크롤 중 옆으로 넘어가지 않게)
let tx = 0, ty = 0, axis = null;
rail.addEventListener('touchstart', (e) => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; axis = null; }, { passive: true });
rail.addEventListener('touchmove', (e) => {
  if (axis || e.touches.length > 1) return;
  const t = e.touches[0], dx = Math.abs(t.clientX - tx), dy = Math.abs(t.clientY - ty);
  if (dx < 8 && dy < 8) return;
  axis = dy > dx ? 'y' : 'x';
  if (axis === 'y' && Math.abs(rail.scrollLeft - cur * step()) < 2) rail.classList.add('ylock');
}, { passive: true });
const touchEnd = () => { axis = null; rail.classList.remove('ylock'); };
rail.addEventListener('touchend', touchEnd);
rail.addEventListener('touchcancel', touchEnd);

// 옆에 흐리게 보이는 슬라이드를 누르면 그 슬라이드로
rail.addEventListener('click', (e) => {
  const s = e.target.closest('.slide');
  if (!s || s.classList.contains('cur')) return;
  e.preventDefault(); e.stopPropagation();
  go(slides.indexOf(s));
}, true);

// 키: ←/→, 1–7로 이동, Esc는 PLANNER 편집 닫기
document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (e.key === 'Escape') { if (plFramed) plClose(); return; }
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); if (!newsStep(1)) go(cur + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!newsStep(-1)) go(cur - 1); }
  else if (/^[1-7]$/.test(e.key)) go(+e.key - 1);
});

function render() {
  compute();
  const { m, d, w } = dateLabel(TODAY);
  document.getElementById('dateTxt').textContent = `${m}월 ${d}일 ${w}요일`;
  document.getElementById('plSub').textContent = `${m}/${d} (${w}) 15577`;
  document.getElementById('volTag').textContent = `Vol.${TODAY.slice(2, 4)} / No.${m}`;
  renderNow(); renderToday(); renderDl(); renderPl(); updatePips();
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('[data-k]').forEach((el) => { el.style.width = el.dataset.p + '%'; prevW[el.dataset.k] = +el.dataset.p; })));
}

let tt;
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); }

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  switch (a.dataset.act) {
    case 'pip': { const i = +a.dataset.i; if (i !== cur) go(i, { push: true }); break; }
    case 'sort': S.sort = a.dataset.sort; render(); break;
    case 'group': { const g = a.dataset.id; S.open[g] = !S.open[g]; a.closest('.grp').classList.toggle('open', S.open[g]); a.setAttribute('aria-expanded', String(S.open[g])); break; }
    case 'selblock': S.selBlock = a.dataset.id; render(); break;
    case 'pledit': if (plFramed && !a.dataset.id) plClose(); else plOpen(a.dataset.id); break;
    case 'follow': S.selBlock = null; render(); break;
  }
});

// 화면 크기가 바뀌어도 지금 슬라이드를 가운데에
let fitT;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { rail.scrollLeft = cur * step(); }, 80); });
addEventListener('storage', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); loadEvents(); } });
setInterval(() => { document.getElementById('clock').textContent = fmtTime(nowMs()); }, 1000);
setInterval(render, 60_000);
// 첫 화면은 항상 '오늘'
render(); loadEvents();
const briefUi = mountBrief({ briefEl: document.getElementById('b-brief'), weekEl: document.getElementById('b-week'), nowMs });
setInterval(() => briefUi.draw(), 60_000);
newsUi = mountNews({ el: document.getElementById('b-news'), nowMs, onDone: () => go(ids.indexOf('news') + 1) });
go(0, { instant: true });
