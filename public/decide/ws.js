// Sabathia WS 화면(2026-12-21 다시 씀). 슬라이드 세 장: 오늘(브리핑·마감·일정, brief.js) + Morning Brief(과학 뉴스, news.js)
// + 이번 주(7일 주간 보드, week.js, 2026-12-23).
// 둘 다 외부(Claude)가 매일 아침 D1에 채운 것을 읽기만 한다. 기기에 아무것도 저장하지 않는다.
// 예전 슬라이드(이번 주 · NOW · TODAY · DEADLINES · PLANNER)와 판단 엔진(engine/·sources.js)·도시 배경(city.js)은
// 2026-12-21 사용자 결정으로 지웠다. git 기록(커밋 400bf8b 이전)에 남아 있어 되돌릴 수 있다.
//
// 넘기기: 좁은 화면은 가로 줄(.sl-rail)이 scroll-snap으로 한 장씩 멈춘다. 1180px 이상은 두 장을 나란히 놓는다(넘기기 없음).
// 주소 ?v=brief|news(넘길 때 replaceState, 위치 표시를 누를 때만 pushState). 첫 화면은 늘 오늘.
// 컴퓨터: ←/→ 는 Morning Brief 카드를 먼저 넘기고 끝 카드에서 옆 슬라이드로, 1·2 키로 이동. 휠로는 넘기지 않는다.
// 폰·패드: 손가락으로 옆으로 밀어 넘긴다(가로 스크롤 그대로). Back/Next 버튼은 없다(2026-12-21)
import { mountBrief } from './brief.js';
import { mountNews } from './news.js';
import { mountWeek } from './week.js?v=73';
import { mountFilm } from './film.js';

const ids = ['brief', 'news', 'week'];
const NAMES = { brief: '오늘', news: 'Morning Brief', week: '이번 주' };
// 넓은 화면은 쪽 두 개: 0쪽 = 오늘 + Morning Brief, 1쪽 = 이번 주
const pageOf = (i) => (i === 2 ? 1 : 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const q = new URLSearchParams(location.search);
const pinned = q.get('now') ? new Date(q.get('now')).getTime() : NaN;
const T0 = Date.now();
const nowMs = () => (Number.isFinite(pinned) ? pinned + (Date.now() - T0) : Date.now());

// ---------- 머리줄: 날짜·시계(한국 시각) ----------
const KST = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', ...o });
const fClock = KST({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDate = KST({ weekday: 'short', month: 'short', day: 'numeric' });
const fYM = KST({ year: '2-digit', month: 'numeric' });
let lastClock = '';
function tick() {
  const t = new Date(nowMs()), c = fClock.format(t);
  if (c === lastClock) return;
  lastClock = c;
  document.getElementById('clock').textContent = c;
  document.getElementById('dateTxt').textContent = fDate.format(t);
  const p = Object.fromEntries(fYM.formatToParts(t).map((x) => [x.type, x.value]));
  document.getElementById('volTag').textContent = `Vol.${p.year} / No.${p.month}`;
}

// ---------- 슬라이드 ----------
const rail = document.getElementById('rail');
const slides = ids.map((id) => document.getElementById('w-' + id));
const wideMq = matchMedia('(min-width:1180px)');
const wide = () => wideMq.matches;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = () => slides[1].offsetLeft - slides[0].offsetLeft || 1;
const pageLeft = (p) => (p ? slides[2].offsetLeft - slides[0].offsetLeft : 0);
const readIdx = () => clamp(Math.round(rail.scrollLeft / step()), 0, ids.length - 1);
let cur = -1, target = null, targetT;
function setCur(i) {
  if (i === cur) return;
  cur = i;
  slides.forEach((el, k) => el.classList.toggle('cur', wide() ? pageOf(k) === pageOf(i) : k === i));
  updatePips();
}
function setUrl(push) {
  const u = new URL(location.href);
  if (!push && u.searchParams.get('v') === ids[cur]) return;
  u.searchParams.set('v', ids[cur]);
  history[push ? 'pushState' : 'replaceState'](history.state, '', u.pathname + u.search + u.hash);
}
// 넘기기(2026-12-22): 줄은 바로 그 자리로 옮기고(부드러운 스크롤 없음), 슬라이드를 옛 자리에서 새 자리로
// translate 로 미끄러뜨린다(--ease, 넘침 없음. 바운스는 사용자가 불편하다고 해서 뺐다). translate는 GPU가 합성만 하므로 넘기는 동안 다시 그리지 않는다.
// 슬라이드의 transform(.cur 크기)과 따로 놀도록 transform 대신 translate 속성을 움직인다
// 2026-12-24: 얼음처럼 미끄러지게(사용자 요청) --ice 곡선 + 더 긴 시간. 넘침 없음
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const EASE = css('--ice') || css('--ease') || 'cubic-bezier(.13,.86,.18,1)';
const ICE_X = 1.6;
// 미끄러지는 동안에는 줄의 scroll-snap을 끈다: 크롬은 움직이는(translate된) 자리로 다시 맞춰서 한 장을 건너뛰거나 밀렸다(2026-12-22 버그).
// 끝나면 snap을 되돌린다(그때는 제자리라 움직이지 않는다)
export function glide(scroller, els, dx, ms = 480) {
  ms = Math.round(ms * ICE_X);
  if (!dx || still() || !els[0] || !els[0].animate) return;
  const left = scroller.scrollLeft;
  scroller.style.scrollSnapType = 'none';
  clearTimeout(scroller._snapT);
  let last = null;
  for (const el of els) {
    if (el._glide) el._glide.cancel();
    try { last = el._glide = el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: ms, easing: EASE }); } catch {}
  }
  const done = () => { scroller.style.scrollSnapType = ''; scroller.scrollLeft = left; };
  if (last) last.finished.then(done, () => {}); else done();
  scroller._snapT = setTimeout(done, ms + 200);
}
function go(i, { push = false, instant = false } = {}) {
  i = clamp(i, 0, ids.length - 1);
  if (wide()) {
    const from = rail.scrollLeft;
    rail.scrollLeft = pageLeft(pageOf(i));
    if (!instant && rail.scrollLeft !== from) glide(rail, slides, rail.scrollLeft - from, 520);
  } else {
    target = i; clearTimeout(targetT); targetT = setTimeout(() => { target = null; }, 900);
    const from = rail.scrollLeft;
    rail.style.scrollSnapType = 'none';
    rail.scrollTo({ left: i * step(), behavior: 'auto' });
    if (!instant && rail.scrollLeft !== from) glide(rail, slides, rail.scrollLeft - from);
    else rail.style.scrollSnapType = '';
  }
  setCur(i); setUrl(push);
}
let settleT;
rail.addEventListener('scroll', () => {
  if (wide()) return;
  const i = readIdx();
  if (target != null) { if (i !== target) return; target = null; }
  setCur(i);
  clearTimeout(settleT); settleT = setTimeout(() => setUrl(false), 140);
}, { passive: true });
addEventListener('popstate', () => {
  const i = ids.indexOf(new URL(location.href).searchParams.get('v'));
  if (i >= 0 && i !== cur) go(i);
});
const place = () => { rail.scrollLeft = wide() ? pageLeft(pageOf(cur)) : cur * step(); };
wideMq.addEventListener('change', () => { const i = cur; cur = -1; setCur(i); place(); });

// 위치 표시: 막대 + 이름. 오늘 슬라이드에는 오늘·내일 마감 수를 빨간 숫자로
const pipsEl = document.getElementById('pips');
pipsEl.innerHTML = ids.map((id, i) => `<button class="pip-b" data-act="pip" data-i="${i}" aria-current="false"><span class="bar"></span><span class="n">${NAMES[id]}</span><span class="bd num"></span></button>`).join('') + '<i class="pip-ind" aria-hidden="true"></i>';
// 끈적한 탭 표시(2026-12-24): 흰 방울이 지금 탭(넓은 화면은 지금 쪽의 탭들)을 덮는다. 옮길 때 가는 쪽 끝이 먼저 늘어나고
// 뒤쪽 끝이 늦게 따라붙으며, 늘어나는 동안 살짝 얇아진다. 끝은 넘침 없이 --ice 로 멈춘다
const pipInd = pipsEl.querySelector('.pip-ind');
let indL = null, indR = null;
function moveInd(instant) {
  const on = [...pipsEl.querySelectorAll('.pip-b[aria-current="true"]')];
  if (!on.length || !pipInd) return;
  const L = on[0].offsetLeft, R = on[on.length - 1].offsetLeft + on[on.length - 1].offsetWidth;
  const set = () => { pipInd.style.left = L + 'px'; pipInd.style.width = (R - L) + 'px'; };
  if (instant || indL == null || still() || !pipInd.animate || (L === indL && R === indR)) { set(); indL = L; indR = R; return; }
  const right = L > indL, fast = 380, slow = 640;
  const kf = (l, r) => ({ left: l + 'px', width: (r - l) + 'px' });
  // 앞쪽 끝이 먼저 닿고(늘어남), 뒤쪽 끝이 늦게 닿는다(줄어듦)
  const mid = right ? kf(indL, R) : kf(L, indR);
  if (pipInd._a) pipInd._a.cancel(); if (pipInd._s) pipInd._s.cancel();
  pipInd._a = pipInd.animate([kf(indL, indR), { ...mid, offset: fast / slow }, kf(L, R)], { duration: slow, easing: EASE });
  pipInd._s = pipInd.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.84)', offset: .4 }, { transform: 'scaleY(1)' }], { duration: slow, easing: 'ease-out' });
  set(); indL = L; indR = R;
}
addEventListener('resize', () => moveInd(true));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveInd(true));
let hot = 0;
function updatePips() {
  pipsEl.querySelectorAll('.pip-b').forEach((b, i) => {
    const n = ids[i] === 'brief' ? hot : 0;
    b.setAttribute('aria-current', String(wide() ? pageOf(i) === pageOf(cur) : i === cur));
    b.setAttribute('aria-label', `${NAMES[ids[i]]}${n ? ` · 임박한 마감 ${n}개` : ''}`);
    b.querySelector('.bd').textContent = n ? String(n) : '';
  });
  moveInd();
}

// Morning Brief 에서는 ←/→ 가 카드를 먼저 넘긴다(넓은 화면에서는 늘)
let newsUi = null;
const newsStep = (dir, e) => {
  const onNews = wide() ? pageOf(cur) === 0 : ids[cur] === 'news';
  return onNews && !!newsUi && newsUi.step(dir);
};

// 휠·트랙패드로는 넘기지 않는다(2026-12-21 사용자 결정): 휠은 슬라이드·카드 안을 위아래로 굴리기만 한다.
// 마우스가 있는 기기(hover·fine pointer)에서는 CSS가 가로 줄과 카드 덱의 가로 스크롤을 막고, 넘기기는 ←/→·1·2 키와 위치 표시로만

// 터치: 처음 움직인 방향이 세로면 손을 뗄 때까지 가로 넘기기를 잠근다(세로 스크롤 중 옆으로 넘어가지 않게)
let tx = 0, ty = 0, axis = null;
rail.addEventListener('touchstart', (e) => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; axis = null; }, { passive: true });
rail.addEventListener('touchmove', (e) => {
  if (axis || e.touches.length > 1 || wide()) return;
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
  if (wide()) return;
  const s = e.target.closest('.slide');
  if (!s || s.classList.contains('cur')) return;
  e.preventDefault(); e.stopPropagation();
  go(slides.indexOf(s));
}, true);

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  // 넓은 화면: → 는 Morning Brief 카드를 넘기다 끝에서 이번 주 쪽으로, ← 는 이번 주에서 1쪽으로
  if (e.key === 'ArrowRight') { e.preventDefault(); if (!newsStep(1, e)) go(wide() ? 2 : cur + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!newsStep(-1, e)) go(wide() ? (pageOf(cur) ? 1 : cur) : cur - 1); }
  else if (/^[123]$/.test(e.key)) go(+e.key - 1);
});

let tt;
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); }

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act="pip"]'); if (!a) return;
  const i = +a.dataset.i; if (i !== cur) go(i, { push: true });
});

// 화면 크기가 바뀌어도 지금 슬라이드를 가운데에
let fitT;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(place, 80); });

// 앱을 닫지 않고 1분 넘게 나갔다 돌아와도 '열 때마다'에 맞게 PIN 오프닝부터(2026-12-26). 새로 열면 서버가 잠금 화면을 준다. 오프라인이면 그대로 둔다
let leftAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leftAt = Date.now(); return; }
  if (!leftAt || Date.now() - leftAt < 60e3 || document.documentElement.dataset.lock || !navigator.onLine) return;
  const c = document.createElement('div'); c.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#080707'; document.body.append(c);
  location.reload();
});

// ---------- 시작 ----------
tick();
setInterval(tick, 5000);
// PIN 오프닝(pin.js)이 떠 있으면 맞을 때까지 기다린다. 그 전에는 /api/* 가 잠겨 있다
if (window.sabPin) await window.sabPin.ok;
mountFilm({ nowMs });   // 아침에 처음 열면 영상 브리핑(film.js)
const briefEl = document.getElementById('b-brief');
const briefUi = mountBrief({ el: briefEl, nowMs });
// 임박(오늘·내일) 마감 수는 그려진 화면에서 센다
new MutationObserver(() => { hot = briefEl.querySelectorAll('.bf-dl.t-hot').length; updatePips(); }).observe(briefEl, { childList: true });
setInterval(() => { if (!document.hidden) briefUi.draw(); }, 60_000);
newsUi = mountNews({ el: document.getElementById('b-news'), nowMs });
const weekUi = mountWeek({ el: document.getElementById('b-week'), nowMs });
setInterval(() => { if (!document.hidden) weekUi.draw(); }, 60_000);
// 첫 화면은 늘 오늘(예전과 같다)
go(0, { instant: true });
