// WS '브리프' 슬라이드(2026-12-17 '오늘', 2026-12-21 다시 그림). /api/today 를 읽어 그린다(쓰지 않는다).
// 데이터는 외부(Claude)가 매일 아침 D1 briefs·gcal_events·brief_deadlines 에 채운다. 날짜는 서버가 Asia/Seoul로 정한다.
// 위에서부터: 창가 그림(날씨) → 날짜 → 브리프 글 → 마감 D-day(가까운 순) → 오늘 일정(하루 띠 + 시간순 줄).
// '이번 주' 슬라이드는 2026-12-21 사용자 결정으로 지웠다(서버 /api/week 는 남아 있음).
// md()·시간 계산·dday 는 순수 함수라 test/brief.mjs 가 node로 확인한다.
import { art, weatherOf, sceneFor, caption, handAngles } from './art.js';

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

const KINDS = { school: '학교', academy: '학원', study: '자습', plan: '계획', exam: '시험', personal: '개인' };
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

function strip(list, st, nowMin) {
  const timed = list.filter((e) => span(e));
  if (!timed.length) return '';
  let a = 6 * 60, b = 24 * 60;
  for (const e of timed) { const [s, en] = span(e); a = Math.min(a, Math.floor(s / 60) * 60); b = Math.max(b, Math.ceil(en / 60) * 60); }
  b = Math.min(b, 24 * 60 + 360);
  const pct = (m) => ((m - a) / (b - a)) * 100;
  const hours = [];
  for (let h = a; h <= b; h += 180) hours.push(`<span style="left:${pct(h)}%">${String((h / 60) % 24).padStart(2, '0')}</span>`);
  // 2026-12-24: 학교처럼 긴 '자리' 일정은 바닥 띠로 깔고, 나머지는 그 위에 얹는다. 위 일정끼리 겹치면 줄(lane)을 나눈다
  const band = (e) => cat(e) === 'school' && span(e)[1] - span(e)[0] >= 120;
  const flag = (e) => `${st[e.id] === 'past' ? ' past' : ''}${st[e.id] === 'now' ? ' on' : st[e.id] === 'next' ? ' nx' : ''}`;
  const pos = (s, en) => `left:${pct(s)}%;width:${Math.max(0.8, pct(en) - pct(s))}%`;
  const bands = timed.filter(band).map((e) => { const [s, en] = span(e); return `<i class="bd c-school${flag(e)}" style="${pos(s, en)}" title="${esc(e.title)}"></i>`; });
  const tops = timed.filter((e) => !band(e)).map((e) => ({ e, sp: span(e) })).sort((x, y) => x.sp[0] - y.sp[0]);
  const ends = [];
  for (const t of tops) { let l = ends.findIndex((x) => x <= t.sp[0]); if (l < 0) { l = ends.length; ends.push(0); } ends[l] = t.sp[1]; t.l = l; }
  const n = Math.max(1, ends.length);
  const bars = bands.join('') + tops.map(({ e, sp, l }) => `<i class="tp c-${cat(e)} sh-${shape(e)}${flag(e)}" style="${pos(sp[0], sp[1])};--l:${l};--n:${n}" title="${esc(e.title)}"></i>`).join('');
  const now = nowMin >= a && nowMin <= b ? `<b class="bf-now" style="left:${pct(nowMin)}%"></b>` : '';
  return `<div class="bf-strip" aria-hidden="true"><div class="bf-track">${bars}${now}</div><div class="bf-hours">${hours.join('')}</div></div>`;
}

function evRow(e, st) {
  const s = st[e.id], k = kindKey(e.kind);
  const time = e.start ? `<span class="t1 num">${esc(e.start)}</span>${e.end ? `<span class="t2 num">${esc(e.end)}</span>` : ''}` : '<span class="t1">종일</span>';
  const tags = s === 'now' ? '<span class="bf-chip on">진행 중</span>' : s === 'next' ? '<span class="bf-chip nx">다음</span>' : '';
  const sub = [kindName(e.kind) && `<span class="kn">${esc(kindName(e.kind))}</span>`, e.location && `<span>${esc(e.location)}</span>`].filter(Boolean).join('<span class="dot">·</span>');
  return `<li class="bf-ev st-${s} c-${cat(e)} sh-${shape(e)}"><div class="bf-time">${time}</div><span class="bf-k" aria-hidden="true"></span><div class="bf-main"><div class="bf-title">${esc(e.title)}${tags}</div>${sub ? `<div class="bf-sub">${sub}</div>` : ''}</div></li>`;
}

function legend(list) {
  const seen = [...new Set(list.map((e) => kindKey(e.kind)).filter((k) => k !== 'none'))];
  if (!seen.length) return '';
  return `<div class="bf-legend">${seen.map((k) => `<span><i class="bf-k k-${k}"></i>${esc(k === 'etc' ? '기타' : KINDS[k])}</span>`).join('')}</div>`;
}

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
function mix(list) {
  const parts = breakdown(list);
  if (!parts.length || (parts.length === 1 && parts[0].k === 'free')) return '';
  const total = parts.reduce((a, x) => a + x.min, 0);
  const name = (k) => (k === 'free' ? '빈 시간' : CATS[k]);
  return `<div class="bf-mix" role="img" aria-label="${parts.map((x) => `${name(x.k)} ${hrs(x.min)}`).join(', ')}">
    <div class="bf-mixbar">${parts.map((x) => `<i class="c-${x.k}" style="flex:${x.min}"></i>`).join('')}</div>
    <div class="bf-mixkey">${parts.map((x) => `<span class="c-${x.k}"><i></i>${name(x.k)} <b class="num">${hrs(x.min)}</b></span>`).join('')}</div></div>`;
}
// 브리핑 글의 굵은 'HH:MM …' 줄에 그 시각 일정의 종류 색을 입힌다
function tint(html, list) {
  return html.replace(/<strong>(\d{1,2}:\d{2})/g, (all, hm) => {
    const e = list.find((x) => x.start === hm.padStart(5, '0') || x.start === hm);
    return e ? `<strong class="bt c-${cat(e)}">${hm}` : all;
  });
}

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

export function renderBrief(el, data, nowMs, news = null) {
  if (!data) { el.innerHTML = loadingHtml; return; }
  if (data.error) { el.innerHTML = errorHtml; return; }
  if (data.locked) { el.innerHTML = lockedHtml('brief'); return; }
  const list = data.events || [];
  const hm = kstHM(nowMs), nowMin = toMin(hm);
  const st = states(list, nowMin);
  const { m, d, w } = dayLabel(data.date);
  const b = data.brief;
  const text = b && String(b.body_md || '').trim();
  const wx = weatherOf(text);
  const sc = sceneFor(list, nowMin);
  const scene = sc.scene;
  const WXN = { clear: '맑음', cloud: '흐림', rain: '비', snow: '눈' };
  const dls = (data.deadlines || []).filter((x) => x && x.title && x.date);
  const soon = dls.filter((x) => daysUntil(data.date, x.date) <= 1).length;

  // 2026-12-25: 오늘 + Morning Brief를 '브리프' 한 화면으로 합치고 짧게(사용자: "두 개가 너무 길어").
  // 그림·지금 한 줄·하루 띠 → 브리핑 첫 문단만 → 마감 3개 → 남은 일정 한 줄씩 → 과학 뉴스 제목 3개
  const head = `<div class="bf-art" data-scene="${scene}" data-wx="${wx}">${art(scene, wx, nowMin)}</div>
    <div class="bf-top"><p class="bf-cap">${caption(sc)}</p>${strip(list, st, nowMin)}</div>`;
  const lead = text ? leadOf(text) : '';
  const brief = lead
    ? `<p class="bf-lead">${lead}</p>`
    : '<p class="bf-none">아직 오늘 브리프가 없어요</p>';
  const DL = 3, dlShow = dls.slice(0, DL);
  const dl = dls.length
    ? `<ol class="bf-dls cm">${dlShow.map((x) => dlRow(x, data.date)).join('')}</ol>${dls.length > DL ? `<p class="bf-more num">마감 ${dls.length - DL}개 더</p>` : ''}`
    : '<p class="bf-none">60일 안에 마감 없음</p>';
  const left = list.filter((e) => st[e.id] !== 'past'), gone = list.length - left.length;
  const evs = left.length
    ? `<ol class="bf-list cm">${left.map((e) => evLine(e, st)).join('')}</ol>${gone ? `<p class="bf-more num">끝난 일정 ${gone}개</p>` : ''}`
    : `<p class="bf-none">${list.length ? '오늘 일정은 다 끝났어요' : '오늘 일정이 없어요'}</p>`;
  const cards = (news && news.news && news.news.cards) || [];
  const nw = cards.length
    ? `<ol class="bf-news">${cards.slice(0, 3).map((c) => newsLine(c)).join('')}</ol>`
    : '<p class="bf-none">오늘 과학 뉴스가 아직 없어요</p>';
  const label = (en, kr, extra = '') => `<h3 class="bf-label"><span>${en}</span><b>${kr}</b>${extra}</h3>`;
  el.innerHTML = `<div class="bf2"><div class="bf-a">${head}
    <section class="bf-sec" aria-label="브리핑">${label('01', '브리핑', b && b.updated_at ? `<em class="num">${esc(updLabel(b.updated_at))}</em>` : '')}${brief}</section></div>
    <div class="bf-b"><section class="bf-sec" aria-label="마감">${label('02', '마감', dls.length ? `<em class="num${soon ? ' hot' : ''}">${soon ? `임박 ${soon}` : `${dls.length}개`}</em>` : '')}${dl}</section>
    <section class="bf-sec" aria-label="남은 일정">${label('03', '남은 일정', left.length ? `<em class="num">${left.length}개</em>` : '')}${evs}</section>
    <section class="bf-sec" aria-label="과학 뉴스">${label('04', 'Morning Brief', cards.length ? `<em class="num">${cards.length}개 중 ${Math.min(3, cards.length)}</em>` : '')}${nw}</section></div></div>`;
}

// 브리핑 첫 문단만: 목록(- …) 앞의 문단, 없으면 첫 두 문장. 굵게(**)는 살린다
export function leadOf(text) {
  const paras = String(text).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  let p = paras.find((x) => !/^[-*#>\d]/.test(x)) || paras[0] || '';
  p = p.replace(/\n/g, ' ');
  const ss = p.match(/[^.!?。]+[.!?。]?/g) || [p];
  if (ss.length > 2) p = ss.slice(0, 2).join('').trim();
  return esc(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function evLine(e, st) {
  const s = st[e.id];
  const time = e.start ? `${esc(e.start)}${e.end ? '–' + esc(e.end) : ''}` : '종일';
  const tag = s === 'now' ? '<span class="bf-chip on">진행 중</span>' : s === 'next' ? '<span class="bf-chip nx">다음</span>' : '';
  return `<li class="bf-ev st-${s} c-${cat(e)} sh-${shape(e)}"><span class="bf-t num">${time}</span><span class="bf-k" aria-hidden="true"></span><span class="bf-title">${esc(shortTitle(e.title))}</span>${tag}</li>`;
}
const shortTitle = (t) => { let x = String(t || '').replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)?/g, ' '); x = x.split(/\s*[:：→]/)[0].replace(/\s+/g, ' ').trim(); return x || String(t || ''); };
const webUrl = (u) => (/^https:\/\//.test(u || '') ? u : '');
function newsLine(c) {
  const u = webUrl(c.source && c.source.url);
  const kind = String(c.kind || '').split('·').pop().trim();
  const t = esc(c.title || '');
  return `<li class="bf-nw">${kind ? `<span class="k">${esc(kind)}</span>` : ''}${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : `<b>${t}</b>`}</li>`;
}

// updated_at: ISO면 한국 시각 HH:MM, 아니면 그대로
function updLabel(s) {
  const t = Date.parse(s);
  return Number.isFinite(t) && /T|\d{2}:\d{2}/.test(s) ? `${kstHM(t)} 업데이트` : `${s} 업데이트`;
}

// ---------- 연결 ----------
// mount(): 처음·화면으로 돌아올 때(1분 넘었으면)·10분마다 다시 받는다. 받은 값은 메모리에만(기기에 저장하지 않음)
// draw()는 1분마다 불러 진행 중·다음 표시만 고친다. 같은 내용이면 DOM을 다시 쓰지 않는다(그림 움직임이 처음부터 다시 시작하지 않게)
export function mountBrief({ el, nowMs }) {
  let today = null, news = null, busy = false, last = 0, prev = '', intro = false;
  const draw = () => {
    const box = { innerHTML: '' };
    renderBrief(box, today, nowMs(), news);
    if (box.innerHTML !== prev) {
      // 장면·날씨가 같으면 그림은 옛 것을 그대로 옮겨 둔다(움직임이 끊기지 않게). 마감 줄 등장 움직임은 처음 한 번만(.fresh)
      const old = el.querySelector('.bf-art');
      const first = !intro && today && !today.error && !today.locked;
      if (first) intro = true;
      prev = box.innerHTML; el.innerHTML = prev;
      const nw = el.querySelector('.bf-art');
      if (old && nw && old.dataset.scene === nw.dataset.scene && old.dataset.wx === nw.dataset.wx) nw.replaceWith(old);
      else watchArt();
      if (first) { el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 1200); }
    }
    // 창 배경 색(2026-12-24): 지금 장면·날씨를 슬라이드에 적어 CSS가 배경을 바꾼다
    const art0 = el.querySelector('.bf-art'), slide = el.closest('.slide');
    if (art0 && slide) { slide.dataset.scene = art0.dataset.scene; slide.dataset.wx = art0.dataset.wx; }
    if (slide && art0 && !slide.classList.contains('tint-on')) setTimeout(() => slide.classList.add('tint-on'), 1500);
    const { h, m } = handAngles(toMin(kstHM(nowMs())));
    el.querySelectorAll('[data-hand]').forEach((p) => p.setAttribute('transform', `rotate(${p.dataset.hand === 'h' ? h : m})`));
  };
  // 그림이 화면 밖(아래로 굴렸을 때)이면 움직임을 멈춘다(.bf-art.off). 다시 보이면 이어서
  let io = null;
  function watchArt() {
    if (io) io.disconnect();
    const a = el.querySelector('.bf-art');
    if (!a || typeof IntersectionObserver === 'undefined') return;
    io = new IntersectionObserver(([e]) => a.classList.toggle('off', !e.isIntersecting));
    io.observe(a);
  }
  async function load() {
    if (busy) return;
    busy = true; last = Date.now();
    const q = new URLSearchParams(location.search).get('date');
    const [t, n] = await Promise.allSettled([get('/api/today' + (q ? `?date=${encodeURIComponent(q)}` : '')), get('/api/news')]);
    if (t.status === 'fulfilled') today = t.value; else today = today && !today.error ? today : { error: true };
    if (n.status === 'fulfilled' && n.value && !n.value.locked) news = n.value;
    busy = false;
    draw();
  }
  draw();
  load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 10 * 60e3);
  el.addEventListener('click', (e) => { if (e.target.closest('[data-act="brief-retry"]')) { today = null; draw(); load(); } });
  return { draw, load };
}
