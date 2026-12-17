// WS 'Morning Brief' 슬라이드(2026-12-17). /api/news 를 읽어 과학 뉴스 카드(보통 5장)를 유리 카드로 그린다(쓰지 않는다).
// 데이터는 외부(Claude)가 매일 아침 D1 news_briefs 에 채운다. 서버가 카드 모양을 맞추고 링크·이미지를 http(s)만 남긴다.
// 여기서도 모든 글자를 이스케이프하고 http(s)가 아닌 주소는 버린다. renderNews()는 순수 함수라 test/news.mjs 가 확인한다.
import { dayLabel, kstHM } from './brief.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const web = (u) => (/^https?:\/\/\S+$/i.test(String(u || '')) ? String(u) : '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const pad = (n) => String(n).padStart(2, '0');

async function get(url) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (r.status === 401 || r.status === 503) return { locked: true };
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

function card(c, i) {
  const img = web(c.image && c.image.url);
  const src = c.source || {};
  const url = web(src.url);
  const name = src.name || host(url);
  const media = img
    ? `<figure class="nw-img"><img src="${esc(img)}" alt="${esc((c.image && c.image.alt) || '')}" loading="${i ? 'lazy' : 'eager'}" decoding="async" referrerpolicy="no-referrer">${c.image.credit ? `<figcaption>${esc(c.image.credit)}</figcaption>` : ''}<span class="nw-no disp" aria-hidden="true">${pad(i + 1)}</span></figure>`
    : `<figure class="nw-img none" aria-hidden="true"><span class="nw-no disp">${pad(i + 1)}</span></figure>`;
  const source = name || url
    ? `<p class="nw-src"><span class="lbl">출처</span>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name || url)}<span aria-hidden="true"> ↗</span></a>` : `<span>${esc(name)}</span>`}</p>`
    : '';
  return `<article class="nw-card${i === 0 ? ' lead' : ''}">${media}<div class="nw-body">
    <span class="nw-idx num">${pad(i + 1)}</span>
    <h3 class="nw-t">${esc(c.title)}</h3>
    ${c.summary ? `<p class="nw-sum">${esc(c.summary)}</p>` : ''}
    ${c.why ? `<div class="nw-why"><span class="lbl">왜 흥미로운가</span><p>${esc(c.why)}</p></div>` : ''}
    ${source}
  </div></article>`;
}

const emptyHtml = (big, small, btn = '') => `<div class="bf-empty"><p class="bf-big">${big}</p><p>${small}</p>${btn}</div>`;

export function renderNews(el, data, nowMs = Date.now()) {
  if (!data) { el.innerHTML = emptyHtml('불러오는 중', ''); return; }
  if (data.error) { el.innerHTML = emptyHtml('불러오지 못했어요', '인터넷 연결을 확인하세요.', '<button class="bf-btn" type="button" data-act="news-retry">다시</button>'); return; }
  if (data.locked) { el.innerHTML = emptyHtml('잠겨 있어요', '이 기기에서 코드를 다시 넣어 주세요.', `<a class="bf-btn" href="/lock?next=${encodeURIComponent('/decide/ws?v=news')}">코드 입력</a>`); return; }
  const { m, d, w } = dayLabel(data.date || new Date(nowMs).toISOString().slice(0, 10));
  const n = data.news;
  const cards = (n && Array.isArray(n.cards) ? n.cards : []).filter((c) => c && c.title);
  const upd = n && n.updated_at && Number.isFinite(Date.parse(n.updated_at)) && /T|\d{2}:\d{2}/.test(n.updated_at) ? `${kstHM(Date.parse(n.updated_at))} 업데이트` : n && n.updated_at ? `${n.updated_at} 업데이트` : '';
  const head = `<div class="bf-head"><h2 class="bf-h">${m}월 ${d}일 <span>${w}요일</span></h2><span class="bf-count num">${cards.length ? `SCIENCE · ${cards.length}` : ''}</span></div>`;
  if (!cards.length) {
    el.innerHTML = head + emptyHtml('아직 오늘 브리핑이 없어요', n && n.bad ? '오늘 데이터 형식이 맞지 않아 보여 줄 수 없어요.' : '매일 아침 과학 뉴스 5개가 채워지면 여기에 보여요.');
    return;
  }
  el.innerHTML = `${head}<div class="nw-grid">${cards.map(card).join('')}</div>${upd ? `<p class="bf-upd num">${esc(upd)}</p>` : ''}`;
  // 이미지를 못 받으면 번호만 남긴다
  el.querySelectorAll('.nw-img img').forEach((im) => im.addEventListener('error', () => im.closest('.nw-img').classList.add('none'), { once: true }));
}

// 처음·화면으로 돌아올 때(1분 넘었으면)·30분마다 다시 받는다. 받은 값은 메모리에만
export function mountNews({ el, nowMs = Date.now }) {
  let data = null, busy = false, last = 0;
  async function load() {
    if (busy) return;
    busy = true; last = Date.now();
    const q = new URLSearchParams(location.search).get('date');
    try { data = await get('/api/news' + (q ? `?date=${encodeURIComponent(q)}` : '')); }
    catch { data = data && !data.error && !data.locked ? data : { error: true }; }
    busy = false;
    renderNews(el, data, nowMs());
  }
  renderNews(el, null);
  load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60e3) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 30 * 60e3);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act="news-retry"]')) { data = null; renderNews(el, null); load(); } });
  return { load };
}
