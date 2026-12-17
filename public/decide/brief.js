// WS '오늘'·'이번 주' 슬라이드(2026-12-17). /api/today·/api/week 를 읽어 그린다(쓰지 않는다).
// 데이터는 외부(Claude)가 매일 아침 D1 briefs·gcal_events 에 채운다. 날짜는 서버가 Asia/Seoul로 정한다.
// md()와 시간 계산은 순수 함수라 test/brief.mjs 가 node로 확인한다.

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
// 끝 시각이 없으면 1시간으로 본다(겹침·진행 중 계산용)
export function span(e) {
  const s = toMin(e.start);
  if (s == null) return null;
  let en = toMin(e.end);
  if (en == null || en <= s) en = s + 60;
  return [s, en];
}
// 시각 있는 일정끼리 겹치면 id 집합
export function overlaps(list) {
  const t = list.map((e) => [e, span(e)]).filter((x) => x[1]);
  const hit = new Set();
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    if (t[i][1][0] < t[j][1][1] && t[j][1][0] < t[i][1][1]) { hit.add(t[i][0].id); hit.add(t[j][0].id); }
  }
  return hit;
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

const KINDS = { school: '학교', academy: '학원', plan: '계획', exam: '시험', personal: '개인' };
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

function strip(list, st, nowMin, ov) {
  const timed = list.filter((e) => span(e));
  if (!timed.length) return '';
  let a = 6 * 60, b = 24 * 60;
  for (const e of timed) { const [s, en] = span(e); a = Math.min(a, Math.floor(s / 60) * 60); b = Math.max(b, Math.ceil(en / 60) * 60); }
  b = Math.min(b, 24 * 60 + 360);
  const pct = (m) => ((m - a) / (b - a)) * 100;
  const hours = [];
  for (let h = a; h <= b; h += 180) hours.push(`<span style="left:${pct(h)}%">${String((h / 60) % 24).padStart(2, '0')}</span>`);
  const bars = timed.map((e) => {
    const [s, en] = span(e);
    return `<i class="k-${kindKey(e.kind)}${st[e.id] === 'past' ? ' past' : ''}${st[e.id] === 'now' || st[e.id] === 'next' ? ' hl' : ''}${ov.has(e.id) ? ' ov' : ''}" style="left:${pct(s)}%;width:${Math.max(0.8, pct(en) - pct(s))}%" title="${esc(e.title)}"></i>`;
  }).join('');
  const now = nowMin >= a && nowMin <= b ? `<b class="bf-now" style="left:${pct(nowMin)}%"></b>` : '';
  return `<div class="bf-strip" aria-hidden="true"><div class="bf-track">${bars}${now}</div><div class="bf-hours">${hours.join('')}</div></div>`;
}

function evRow(e, st, ov) {
  const s = st[e.id], k = kindKey(e.kind);
  const time = e.start ? `<span class="t1 num">${esc(e.start)}</span>${e.end ? `<span class="t2 num">${esc(e.end)}</span>` : ''}` : '<span class="t1">종일</span>';
  const tags = [
    s === 'now' ? '<span class="bf-chip on">진행 중</span>' : s === 'next' ? '<span class="bf-chip nx">다음</span>' : '',
    ov.has(e.id) ? '<span class="bf-chip warn">겹침</span>' : '',
  ].join('');
  const sub = [kindName(e.kind) && `<span class="kn">${esc(kindName(e.kind))}</span>`, e.location && `<span>${esc(e.location)}</span>`].filter(Boolean).join('<span class="dot">·</span>');
  return `<li class="bf-ev st-${s}"><div class="bf-time">${time}</div><span class="bf-k k-${k}" aria-hidden="true"></span><div class="bf-main"><div class="bf-title">${esc(e.title)}${tags}</div>${sub ? `<div class="bf-sub">${sub}</div>` : ''}</div></li>`;
}

function legend(list) {
  const seen = [...new Set(list.map((e) => kindKey(e.kind)).filter((k) => k !== 'none'))];
  if (!seen.length) return '';
  return `<div class="bf-legend">${seen.map((k) => `<span><i class="bf-k k-${k}"></i>${esc(k === 'etc' ? '기타' : KINDS[k])}</span>`).join('')}</div>`;
}

export function renderBrief(el, data, nowMs) {
  if (!data) { el.innerHTML = loadingHtml; return; }
  if (data.error) { el.innerHTML = errorHtml; return; }
  if (data.locked) { el.innerHTML = lockedHtml('brief'); return; }
  const list = data.events || [];
  const nowMin = toMin(kstHM(nowMs));
  const st = states(list, nowMin), ov = overlaps(list);
  const { m, d, w } = dayLabel(data.date);
  const head = `<div class="bf-head"><h2 class="bf-h">${m}월 ${d}일 <span>${w}요일</span></h2><span class="bf-count num">${list.length ? `일정 ${list.length}` : ''}</span></div>`;
  const evs = list.length
    ? `${strip(list, st, nowMin, ov)}<ol class="bf-list">${list.map((e) => evRow(e, st, ov)).join('')}</ol>${legend(list)}`
    : '<p class="bf-none">오늘 일정이 없어요</p>';
  const b = data.brief;
  const brief = b && String(b.body_md || '').trim()
    ? `<article class="bf-md">${md(b.body_md)}</article>${b.updated_at ? `<p class="bf-upd num">${esc(updLabel(b.updated_at))}</p>` : ''}`
    : '<div class="bf-empty sm"><p class="bf-big">아직 오늘 브리프가 없어요</p><p>매일 아침 채워지면 여기에 보여요.</p></div>';
  el.innerHTML = `${head}<section class="bf-sec" aria-label="오늘 일정">${evs}</section><section class="bf-sec" aria-label="브리프"><h3 class="bf-label">BRIEF</h3>${brief}</section>`;
}

// updated_at: ISO면 한국 시각 HH:MM, 아니면 그대로
function updLabel(s) {
  const t = Date.parse(s);
  return Number.isFinite(t) && /T|\d{2}:\d{2}/.test(s) ? `${kstHM(t)} 업데이트` : `${s} 업데이트`;
}

export function renderWeek(el, data, nowMs) {
  if (!data) { el.innerHTML = loadingHtml; return; }
  if (data.error) { el.innerHTML = errorHtml; return; }
  if (data.locked) { el.innerHTML = lockedHtml('week'); return; }
  const days = data.days || [];
  const total = days.reduce((n, d) => n + d.events.length, 0);
  const nowMin = toMin(kstHM(nowMs));
  const rows = days.map((day, i) => {
    const { m, d, w, wd } = dayLabel(day.date);
    const st = i === 0 ? states(day.events, nowMin) : {};
    const ov = overlaps(day.events);
    const items = day.events.length
      ? `<ul>${day.events.map((e) => `<li class="${st[e.id] === 'past' ? 'past' : ''}"><span class="wk-t num">${e.start ? esc(e.start) : '종일'}</span><span class="bf-k k-${kindKey(e.kind)}" aria-hidden="true"></span><span class="wk-n">${esc(e.title)}${e.location ? `<small>${esc(e.location)}</small>` : ''}${ov.has(e.id) ? '<span class="bf-chip warn">겹침</span>' : ''}</span></li>`).join('')}</ul>`
      : '<p class="wk-none">—</p>';
    return `<div class="wk-day${i === 0 ? ' today' : ''}${wd === 0 || wd === 6 ? ' wkend' : ''}"><div class="wk-date"><span class="num">${m}/${d}</span><span class="wk-w">${w}</span>${i === 0 ? '<span class="bf-chip on">오늘</span>' : ''}</div>${items}</div>`;
  }).join('');
  const all = days.flatMap((d) => d.events);
  el.innerHTML = total
    ? `<div class="bf-head"><h2 class="bf-h">이번 주</h2><span class="bf-count num">일정 ${total}</span></div><div class="wk">${rows}</div>${legend(all)}`
    : `<div class="bf-head"><h2 class="bf-h">이번 주</h2></div><div class="bf-empty"><p class="bf-big">이번 주 일정이 아직 없어요</p><p>캘린더가 채워지면 날짜별로 보여요.</p></div>`;
}

// ---------- 연결 ----------
// mount(): 처음·화면으로 돌아올 때·10분마다 다시 받는다. 받은 값은 메모리에만(기기에 저장하지 않음)
export function mountBrief({ briefEl, weekEl, nowMs, onData }) {
  let today = null, week = null, busy = false, last = 0;
  const draw = () => { renderBrief(briefEl, today, nowMs()); renderWeek(weekEl, week, nowMs()); };
  async function load() {
    if (busy) return;
    busy = true; last = Date.now();
    const q = new URLSearchParams(location.search).get('date');
    const qs = q ? `?date=${encodeURIComponent(q)}` : '';
    const [t, w] = await Promise.allSettled([get('/api/today' + qs), get('/api/week' + qs)]);
    today = t.status === 'fulfilled' ? t.value : (today && !today.error ? today : { error: true });
    week = w.status === 'fulfilled' ? w.value : (week && !week.error ? week : { error: true });
    busy = false;
    draw();
    onData && onData(today, week);
  }
  draw();
  load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 10 * 60e3);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act="brief-retry"]')) { today = week = null; draw(); load(); } });
  return { draw, load };
}
