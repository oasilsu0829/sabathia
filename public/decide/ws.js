// Sabathia WS 화면(2026-12-21 다시 씀). 슬라이드 세 장: 오늘(브리핑·마감·일정, brief.js) + Morning Brief(과학 뉴스, news.js)
// + 이번 주(7일 주간 보드, week.js, 2026-12-23) + Task(학원별 숙제, task.js, 2026-12-29. 여기만 /api/tasks 에 쓴다).
// 둘 다 외부(Claude)가 매일 아침 D1에 채운 것을 읽기만 한다. 기기에 아무것도 저장하지 않는다.
// 예전 슬라이드(이번 주 · NOW · TODAY · DEADLINES · PLANNER)와 판단 엔진(engine/·sources.js)·도시 배경(city.js)은
// 2026-12-21 사용자 결정으로 지웠다. git 기록(커밋 400bf8b 이전)에 남아 있어 되돌릴 수 있다.
//
// 넘기기: 가로 줄(.sl-rail)이 scroll-snap으로 한 장씩 멈춘다. 넓은 화면도 한 장씩(2026-12-29 사용자 결정, 그 전엔 두 장 나란히).
// 주소 ?v=brief|news(넘길 때 replaceState, 위치 표시를 누를 때만 pushState). 첫 화면은 늘 오늘.
// 컴퓨터: ←/→ 는 Morning Brief 카드를 먼저 넘기고 끝 카드에서 옆 슬라이드로, 1·2 키로 이동. 휠로는 넘기지 않는다.
// 폰·패드: 손가락으로 옆으로 밀어 넘긴다(가로 스크롤 그대로). Back/Next 버튼은 없다(2026-12-21)
import { mountBrief } from './brief.js?v=86';
import { mountNews } from './news.js?v=83';
import { mountWeek, openBox } from './week.js?v=85';
import { mountTask } from './task.js?v=86';
import { mountFilm } from './film.js';

const ids = ['brief', 'news', 'week', 'task'];
const NAMES = { brief: '오늘', news: 'Morning Brief', week: '이번 주', task: 'Task' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const q = new URLSearchParams(location.search);
const pinned = q.get('now') ? new Date(q.get('now')).getTime() : NaN;
const T0 = Date.now();
const nowMs = () => (Number.isFinite(pinned) ? pinned + (Date.now() - T0) : Date.now());

// ---------- 머리줄: 날짜·시계(한국 시각) ----------
const KST = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', ...o });
const fClock = KST({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDate = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' });
const fYM = KST({ year: '2-digit', month: 'numeric' });
const kstDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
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
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = () => slides[1].offsetLeft - slides[0].offsetLeft || 1;
const readIdx = () => clamp(Math.round(rail.scrollLeft / step()), 0, ids.length - 1);
let taskUi = null, added = 0;
let cur = -1, target = null, targetT;
function setCur(i) {
  if (i === cur) return;
  cur = i;
  slides.forEach((el, k) => el.classList.toggle('cur', k === i));
  updatePips();
  if (ids[i] === 'task' && taskUi) taskUi.load();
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
  scroller._gliding = true;
  clearTimeout(scroller._snapT);
  let last = null;
  for (const el of els) {
    if (el._glide) el._glide.cancel();
    try { last = el._glide = el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: ms, easing: EASE }); } catch {}
  }
  const done = () => { scroller._gliding = false; scroller.style.scrollSnapType = ''; scroller.scrollLeft = left; };
  if (last) last.finished.then(done, () => {}); else done();
  scroller._snapT = setTimeout(done, ms + 200);
}
function go(i, { push = false, instant = false } = {}) {
  i = clamp(i, 0, ids.length - 1);
  target = i; clearTimeout(targetT); targetT = setTimeout(() => { target = null; }, 900);
  const from = rail.scrollLeft;
  rail.style.scrollSnapType = 'none';
  rail.scrollTo({ left: i * step(), behavior: 'auto' });
  if (!instant && rail.scrollLeft !== from) glide(rail, slides, rail.scrollLeft - from);
  else rail.style.scrollSnapType = '';
  setCur(i); setUrl(push);
}
let settleT;
rail.addEventListener('scroll', () => {
  if (rail._gliding) return; // 미끄러지는 동안 크롬이 scrollLeft를 잠깐 줄여서 옆 장으로 잘못 읽었다(그사이 누른 것이 먹힘, 2026-12-29)
  const i = readIdx();
  if (target != null) { if (i !== target) return; target = null; }
  setCur(i);
  clearTimeout(settleT); settleT = setTimeout(() => setUrl(false), 140);
}, { passive: true });
addEventListener('popstate', () => {
  const i = ids.indexOf(new URL(location.href).searchParams.get('v'));
  if (i >= 0 && i !== cur) go(i);
});
const place = () => { rail.scrollLeft = cur * step(); };

// 위치 표시: 막대 + 이름. 오늘 슬라이드에는 오늘·내일 마감 수를 빨간 숫자로
const pipsEl = document.getElementById('pips');
pipsEl.innerHTML = ids.map((id, i) => `<button class="pip-b" data-act="pip" data-i="${i}" aria-current="false"><span class="bar"></span><span class="n">${NAMES[id]}</span><span class="bd num"></span></button>`).join('') + '<i class="pip-ind" aria-hidden="true"></i>';
// 탭 표시: 흰 면이 지금 탭을 덮는다. 옮길 때 가는 쪽 끝이 먼저 늘어나고
// 뒤쪽 끝이 늦게 따라붙는다(얇아지는 효과는 2026-12-29 '먹'에서 뺌). 끝은 넘침 없이 --ice 로 멈춘다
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
  if (pipInd._a) pipInd._a.cancel();
  pipInd._a = pipInd.animate([kf(indL, indR), { ...mid, offset: fast / slow }, kf(L, R)], { duration: slow, easing: EASE });
  set(); indL = L; indR = R;
}
addEventListener('resize', () => moveInd(true));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveInd(true));
let hot = 0, need = 0;
function updatePips() {
  pipsEl.querySelectorAll('.pip-b').forEach((b, i) => {
    const n = ids[i] === 'brief' ? hot : ids[i] === 'task' ? need : 0;
    b.setAttribute('aria-current', String(i === cur));
    b.setAttribute('aria-label', `${NAMES[ids[i]]}${n ? ` · ${ids[i] === 'task' ? '답할 숙제' : '임박한 마감'} ${n}개` : ''}`);
    b.querySelector('.bd').textContent = n ? String(n) : '';
  });
  moveInd();
}

// Morning Brief 에서는 ←/→ 가 카드를 먼저 넘긴다
let newsUi = null;
const newsStep = (dir, e) => {
  return ids[cur] === 'news' && !!newsUi && newsUi.step(dir);
};

// 휠·트랙패드로는 넘기지 않는다(2026-12-21 사용자 결정): 휠은 슬라이드·카드 안을 위아래로 굴리기만 한다.
// 마우스가 있는 기기(hover·fine pointer)에서는 CSS가 가로 줄과 카드 덱의 가로 스크롤을 막고, 넘기기는 ←/→·1·2 키와 위치 표시로만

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

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); if (!newsStep(1, e)) go(cur + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!newsStep(-1, e)) go(cur - 1); }
  else if (/^[1-4]$/.test(e.key)) go(+e.key - 1);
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

// 앱을 닫지 않고 1분 넘게 나갔다 돌아와도 '열 때마다'에 맞게 오프닝부터(2026-12-26). 새로 열면 서버가 잠금 화면을 준다. 오프라인이면 그대로 둔다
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
// 오프닝(opening.js)이 떠 있으면 터치할 때까지 기다린다. 그 전에는 /api/* 가 잠겨 있다
if (window.sabPin) await window.sabPin.ok;
mountFilm({ nowMs });   // 아침에 처음 열면 영상 브리핑(film.js)
const briefEl = document.getElementById('b-brief');
const briefUi = mountBrief({ el: briefEl, nowMs, added: () => added });
// 저녁 오늘 화면의 버튼: 숙제 넣기 = Task의 여러 줄 입력, Daily-boxing = 시간에 놓기
briefEl.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act="hw"],[data-act="box"]'); if (!a || !taskUi) return;
  if (a.dataset.act === 'box') return openBox(kstDay.format(nowMs()), taskUi.load);
  go(ids.indexOf('task'), { push: true }); taskUi.many(briefUi.classes());
});
// 임박(오늘·내일) 마감 수는 그려진 화면에서 센다
new MutationObserver(() => { hot = briefEl.querySelectorAll('.bf-dl.t-hot').length; updatePips(); }).observe(briefEl, { childList: true });
setInterval(() => { if (!document.hidden) briefUi.draw(); }, 60_000);
newsUi = mountNews({ el: document.getElementById('b-news'), nowMs });
const weekUi = mountWeek({ el: document.getElementById('b-week'), nowMs });
setInterval(() => { if (!document.hidden) weekUi.draw(); }, 60_000);
taskUi = mountTask({ el: document.getElementById('b-task'), nowMs, onNeed: (n, m) => { need = n; updatePips(); if (m !== added) { added = m; briefUi.draw(); } } });
// 첫 화면은 늘 오늘(예전과 같다)
go(0, { instant: true });
