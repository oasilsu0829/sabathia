// WS 'Morning Brief' 슬라이드(2026-12-17, 2026-12-18 아티팩트 'Morning Brief · Glass' 모양으로 다시 그림).
// /api/news 를 읽어(쓰지 않는다) 어두운 바탕 + 카드마다 바뀌는 색 번짐 위에 유리 카드를 옆으로 넘긴다.
// 번짐(2026-12-21): 크게 흐린 원 3장이 늘 움직이던 것을 멈춘 그라데이션 두 겹으로 바꿨다. 카드를 넘길 때 안 보이는 겹에
// 새 색을 칠하고 opacity만 바꿔 겹쳐 보인다(GPU가 합성만 함, 매 프레임 다시 그리지 않음)
// 위 = 'Morning' + 호 번호·날짜 + 진행 막대, 가운데 = 카드(사진 · 종류 · 제목 · 문단 · Why it matters · Source), 끝 = 오늘의 질문, 아래 = Back/Next.
// 데이터는 외부(Claude)가 매일 아침 D1 news_briefs 에 채운다. 서버가 카드 모양을 맞추고 링크·이미지를 http(s)만 남긴다.
// 여기서도 모든 글자를 이스케이프하고 http(s)가 아닌 주소, #색이 아닌 색은 버린다. renderNews()는 순수 함수라 test/news.mjs 가 확인한다.

import { artFor } from './mbart.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const web = (u) => (/^https?:\/\/\S+$/i.test(String(u || '')) ? String(u) : '');
const hex = (v) => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(v || '')) ? String(v) : '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const pad = (n) => String(n).padStart(2, '0');

// 아티팩트의 카드 색(번짐 3개 + 강조색)을 순서대로 돌려 쓴다. 데이터에 colors·accent 가 있으면 그것
const PAL = [
  ['#1a5a7a', '#6a2a8a', '#06121a', '#8ad8ff'],
  ['#2a6a3a', '#c8a23a', '#08140a', '#c8f08a'],
  ['#1a2a8a', '#1a6a8a', '#060a1a', '#9ab8ff'],
  ['#3a1a8a', '#c83a8a', '#0e0618', '#ff9ad8'],
  ['#c86a8a', '#2a6a6a', '#140a10', '#ffb8c8'],
];
const END = ['#1a5a7a', '#2a6a3a', '#c86a8a', '#8ad8ff'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 길게 누르면 복사하는 기사 코드: MB-YYYYMMDD-N (그날 news_briefs 의 N번째 카드, 1부터). Claude에 붙여넣어 그 기사를 가리킨다
export const cardCode = (date, i) => `MB-${String(date).replace(/-/g, '')}-${i + 1}`;

export function enDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DOW[w]}, ${MON[m - 1]} ${d}`;
}

async function get(url) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (r.status === 401 || r.status === 503) return { locked: true };
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// 번짐 3개 = 왼쪽 위 · 오른쪽 가운데 · 아래쪽 원형 그라데이션(예전 원 3장 자리)
export const meshBg = (cs) =>
  `radial-gradient(60% 46% at 12% 6%,${cs[0]} 0,transparent 72%),radial-gradient(58% 50% at 96% 46%,${cs[1]} 0,transparent 72%),radial-gradient(75% 52% at 30% 104%,${cs[2]} 0,transparent 74%)`;

function colorsOf(c, i) {
  const p = PAL[i % PAL.length];
  const cs = Array.isArray(c.colors) ? c.colors.map(hex).filter(Boolean) : [];
  return { c: (cs.length === 3 ? cs : p.slice(0, 3)).join(','), a: hex(c.accent) || p[3] };
}

function card(c, i, date) {
  const { c: cs, a } = colorsOf(c, i);
  const img = web(c.image && c.image.url);
  const src = c.source || {};
  const url = web(src.url);
  const name = src.name || host(url);
  const credit = c.image && c.image.credit;
  const creditUrl = web(c.image && c.image.link);
  const cap = credit ? `<figcaption>${creditUrl ? `<a href="${esc(creditUrl)}" target="_blank" rel="noopener noreferrer">${esc(credit)}</a>` : `<span>${esc(credit)}</span>`}</figcaption>` : '';
  const media = img
    ? `<figure class="mb-ph"><img src="${esc(img)}" alt="${esc((c.image && c.image.alt) || '')}" loading="${i ? 'lazy' : 'eager'}" decoding="async" referrerpolicy="no-referrer" data-i="${i}">${cap}</figure>`
    : `<figure class="mb-ph art">${artFor(i)}</figure>`;
  const body = (Array.isArray(c.body) && c.body.length ? c.body : c.summary ? [c.summary] : []).map((p) => `<p>${esc(p)}</p>`).join('');
  const source = url
    ? `<a class="mb-src" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Source · ${esc(name || url)} ↗</a>`
    : name ? `<span class="mb-src">Source · ${esc(name)}</span>` : '';
  return `<section class="mb-slide" data-c="${esc(cs)}" data-a="${esc(a)}"><article class="mb-glass" data-code="${esc(cardCode(date, i))}">${media}<div class="mb-in">
    <div class="mb-kind">${esc(c.kind || `Science · ${pad(i + 1)}`)}</div>
    <h1 class="mb-t">${esc(c.title)}</h1>
    ${body}
    ${c.why ? `<div class="mb-why"><b>Why it matters</b>${esc(c.why)}</div>` : ''}
    ${source}
  </div></article></section>`;
}

// Back/Next 버튼은 2026-12-21 사용자 결정으로 뺐다: 컴퓨터는 ←/→, 폰은 손가락으로 넘긴다
function shell(head, slides) {
  return `<div class="mb"><div class="mb-bg" aria-hidden="true"><i></i><i></i></div>
    <header class="mb-head">${head}<div class="mb-prog" aria-hidden="true">${slides.map(() => '<i></i>').join('')}</div></header>
    <div class="mb-deck">${slides.join('')}</div>
    <div class="mb-toast" role="status" aria-live="polite"></div>
  </div>`;
}

const note = (big, small, btn = '') =>
  `<section class="mb-slide" data-c="${END.slice(0, 3).join(',')}" data-a="${END[3]}"><article class="mb-glass mb-q"><b>Morning Brief</b><h1 class="mb-t">${big}</h1>${small ? `<p class="mb-dim">${small}</p>` : ''}${btn}</article></section>`;

export function renderNews(el, data, nowMs = Date.now()) {
  const plain = (big, small, btn) => { el.innerHTML = shell('<div class="mb-row"><b>Morning</b><span></span></div>', [note(big, small, btn)]); };
  if (!data) return plain('불러오는 중', '');
  if (data.error) return plain('불러오지 못했어', '인터넷 연결을 확인해 줘.', '<button class="mb-btn" type="button" data-act="news-retry">다시</button>');
  if (data.locked) return plain('잠겨 있어', '이 기기에서 코드를 다시 넣어 줘.', `<a class="mb-btn" href="/lock?next=${encodeURIComponent('/decide/ws?v=news')}">코드 입력</a>`);
  const date = data.date || new Date(nowMs).toISOString().slice(0, 10);
  const n = data.news;
  const cards = (n && Array.isArray(n.cards) ? n.cards : []).filter((c) => c && c.title);
  const issue = n && Number.isInteger(n.issue) && n.issue > 0 ? `Issue ${pad(n.issue)} · ` : '';
  const head = `<div class="mb-row"><b>Morning</b><span class="num">${esc(issue)}${enDate(date)}</span></div>`;
  if (!cards.length) {
    el.innerHTML = shell(head, [note('아직 오늘 브리핑이 없어', n && n.bad ? '오늘 데이터 형식이 맞지 않아 보여 줄 수 없어.' : '매일 아침 기사가 채워지면 여기에 보여.')]);
    return;
  }
  const slides = cards.map((c, i) => card(c, i, date));
  if (n.question) {
    slides.push(`<section class="mb-slide" data-c="${END.slice(0, 3).join(',')}" data-a="${END[3]}"><article class="mb-glass mb-q"><b>Question of the day</b><h1 class="mb-t">${esc(n.question)}</h1><p class="mb-dim">오늘은 여기까지야. 내일 아침에 또 보자.</p></article></section>`);
  }
  el.innerHTML = shell(head, slides);
}

// 처음·화면으로 돌아올 때(1분 넘었으면)·30분마다 다시 받는다. 받은 값은 메모리에만
// step(+1|-1): 카드를 한 장 넘기면 true, 끝이라 못 넘기면 false(그러면 WS가 옆 슬라이드로). onDone: 마지막 카드의 Done
export function mountNews({ el, nowMs = Date.now, onDone = () => {} }) {
  let data = null, busy = false, last = 0, cur = 0, io = null, deck = null, slides = [];
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let painted = '', quietUntil = 0;
  function paint(cs) {
    const bg = meshBg(cs);
    if (bg === painted) return;
    painted = bg;
    const layers = el.querySelectorAll('.mb-bg i'); if (layers.length < 2) return;
    const [a, b] = layers[0].classList.contains('on') ? [layers[0], layers[1]] : [layers[1], layers[0]];
    b.style.backgroundImage = bg;
    b.classList.add('on'); a.classList.remove('on');
  }
  function set(i) {
    cur = i;
    const s = slides[i]; if (!s) return;
    const root = el.querySelector('.mb');
    slides.forEach((x, k) => x.classList.toggle('on', k === i));
    el.querySelectorAll('.mb-prog i').forEach((b, k) => b.classList.toggle('f', k <= i));
    paint(s.dataset.c.split(','));
    root.style.setProperty('--acc', s.dataset.a);
  }
  // 카드 넘기기(2026-12-22): 덱은 바로 옮기고 카드를 옛 자리에서 translate 로 미끄러뜨린다(ws.js glide 와 같다, 넘침 없음)
  const easing = () => { const c = getComputedStyle(document.documentElement); return c.getPropertyValue('--ice').trim() || c.getPropertyValue('--ease').trim() || 'cubic-bezier(.13,.86,.18,1)'; }; // 2026-12-24 얼음처럼
  function to(i, instant) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (!deck) return;
    const from = deck.scrollLeft, dest = i * deck.clientWidth;
    // 미끄러지는 동안 scroll-snap을 끈다: 켜 두면 크롬이 translate된 카드 자리로 다시 맞춰 한 장을 건너뛰거나 밀렸다(2026-12-22 버그)
    deck.style.scrollSnapType = 'none';
    clearTimeout(deck._snapT);
    deck.scrollTo({ left: dest, behavior: 'auto' });
    const dx = deck.scrollLeft - from;
    const restore = () => { deck.style.scrollSnapType = ''; deck.scrollLeft = dest; };
    if (!instant && !still() && dx && deck.animate) {
      quietUntil = Date.now() + 800; // 미끄러지는 동안 옛 카드가 잠깐 보여도 지금 카드를 바꾸지 않게
      let last = null;
      for (const s of slides) {
        if (s._glide) s._glide.cancel();
        try { last = s._glide = s.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 740, easing: easing() }); } catch {}
      }
      if (last) last.finished.then(restore, () => {});
      deck._snapT = setTimeout(restore, 940);
    } else restore();
    set(i);
  }
  function wire() {
    if (io) io.disconnect();
    deck = el.querySelector('.mb-deck');
    slides = deck ? [...deck.children] : [];
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && Date.now() > quietUntil) set(slides.indexOf(e.target)); }), { root: deck, threshold: 0.6 });
    slides.forEach((s) => io.observe(s));
    el.querySelectorAll('.mb-ph img').forEach((im) => im.addEventListener('error', () => { const f = im.closest('.mb-ph'); f.classList.add('art'); f.innerHTML = artFor(+im.dataset.i); }, { once: true }));
    const keep = Math.min(cur, slides.length - 1);
    set(Math.max(0, keep));
    if (keep > 0) requestAnimationFrame(() => to(keep, true));
  }
  function draw() { renderNews(el, data, nowMs()); painted = ''; wire(); }
  async function load() {
    if (busy) return;
    busy = true; last = Date.now();
    const q = new URLSearchParams(location.search).get('date');
    try { data = await get('/api/news' + (q ? `?date=${encodeURIComponent(q)}` : '')); }
    catch { data = data && !data.error && !data.locked ? data : { error: true }; }
    busy = false;
    draw();
  }
  draw();
  load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 30 * 60e3);
  addEventListener('resize', () => { if (deck) deck.scrollLeft = cur * deck.clientWidth; });
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'news-retry') { data = null; draw(); load(); }
  });
  // 기사 카드를 길게 누르면(0.5초) 진동 + 글로우 + 코드 복사. 움직이면(넘기기·스크롤) 취소
  let hold = null, held = false;
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    try {
      const t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch { return false; }
  }
  function toast(msg) {
    const t = el.querySelector('.mb-toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2200);
  }
  function cancel() { if (hold) { clearTimeout(hold.t); hold = null; } }
  el.addEventListener('pointerdown', (e) => {
    held = false; cancel();
    const g = e.target.closest('.mb-glass[data-code]');
    if (!g || (e.pointerType === 'mouse' && e.button !== 0)) return;
    hold = { g, x: e.clientX, y: e.clientY, retry: false, t: setTimeout(async () => {
      const h = hold; if (!h) return;
      held = true;
      try { navigator.vibrate && navigator.vibrate(30); } catch {}
      g.classList.remove('mb-held'); void g.offsetWidth; g.classList.add('mb-held');
      setTimeout(() => g.classList.remove('mb-held'), 1200);
      if (await copy(g.dataset.code)) { toast(`복사됨 · ${g.dataset.code}`); hold = null; }
      else h.retry = true; // 사용자 동작 없이는 막는 브라우저: 손을 뗄 때 한 번 더
    }, 500) };
  });
  el.addEventListener('pointermove', (e) => { if (hold && !held && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) cancel(); });
  el.addEventListener('pointerup', async () => {
    const h = hold; cancel();
    if (h && h.retry) toast((await copy(h.g.dataset.code)) ? `복사됨 · ${h.g.dataset.code}` : `복사 못 함 · ${h.g.dataset.code}`);
  });
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('scroll', cancel, true);
  el.addEventListener('contextmenu', (e) => { if (e.target.closest('.mb-glass[data-code]')) e.preventDefault(); });
  // 길게 누른 뒤 손을 뗄 때 생기는 클릭(출처 링크 등)은 무시
  el.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);

  return {
    load,
    step(dir) {
      const i = cur + dir;
      if (!slides.length || i < 0 || i > slides.length - 1) return false;
      to(i); return true;
    },
  };
}
