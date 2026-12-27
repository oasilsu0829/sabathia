// WS 아침 영상(2026-12-27). 그날 아침(04~12시, 한국 시각)에 이 기기에서 처음 열면 PIN 오프닝 뒤에 전체 화면으로 나온다.
// 순서: 브리핑(내 하루) → 브리프(세상 소식) → 저절로 닫힘. 다시 보기 = 오늘 슬라이드 '01 브리핑' 줄의 '영상 보기'.
// 영상은 외부(Claude)가 매일 아침 D1 films 에 넣는 그리기 코드다(/api/film). 일정·뉴스에서 나온 코드라 믿지 않는다:
//   sandbox iframe(allow-scripts 만, 출처 없음) + CSP(밖으로 연결 금지) 안에서만 돌려서 쿠키·/api·WS 화면에 손댈 수 없다.
// film/lib.js(펭귄·도구)·sound.js(재즈·효과음)·piano.js(피아노 녹음)는 개인 정보가 없는 공용 파일이다. 원본은 claude.ai 아티팩트 '오늘의 브리핑'
const DAY = 'sabathia.ws.film', SND = 'sabathia.ws.snd';
const KST = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' });
// 아침에 처음인가: 04:00~11:59, 오늘 영상이 있고, 이 기기에서 오늘 아직 안 봤을 때
export function shouldAuto(nowMs, filmDate, seen) {
  const [d, hm] = KST.format(new Date(nowMs)).split(' ');
  return !!filmDate && filmDate === d && seen !== d && hm >= '04:00' && hm < '12:00';
}
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const text = async (u) => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
const safe = (js) => js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const CSS = `*{box-sizing:border-box;min-width:0}html,body{margin:0;height:100%;background:#fff;color:#141414;overflow:hidden;overscroll-behavior:none}
body{font:700 15px/1.3 "Noto Sans KR",system-ui,sans-serif;display:grid;place-items:center;-webkit-tap-highlight-color:transparent;user-select:none}
main{width:min(100vw,calc((100dvh - 130px)*.5625))}main.wide{width:min(100vw,calc((100dvh - 130px)*1.7778))}
canvas{display:block;width:100%;aspect-ratio:9/16}main.wide canvas{aspect-ratio:16/9}
nav{display:grid;grid-template-columns:1fr 1fr auto;height:52px}button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;touch-action:manipulation}
nav [role=tab]{border-bottom:3px solid transparent;color:#6f6d68}nav [aria-selected=true]{border-color:#026395;color:#141414}nav button:disabled{opacity:.35}
#x{padding:0 18px}.bar{display:flex;align-items:center;gap:8px;height:60px;padding:0 12px}.bar button{height:44px;padding:0 13px;background:#026395;color:#fff;white-space:nowrap}
small{display:block;height:18px;font-size:11px;color:#6f6d68;text-align:center}
#sd[aria-pressed=false]{background:none;color:inherit;box-shadow:inset 0 0 0 1.5px #026395}input{flex:1;height:44px;accent-color:#026395}
:focus-visible{outline:3px solid #026395;outline-offset:-3px}`;

// 틀 안에서 도는 재생기. 위 두 전역(BRIEFING·BRIEF)과 SOUND 를 쓴다
function player(startSound) {
  const $ = (i) => document.getElementById(i), cv = $('cv'), x = cv.getContext('2d'), F = [window.BRIEFING, window.BRIEF], tell = (m) => parent.postMessage(m, '*');
  let k = F[0] ? 0 : 1, t = 0, last = 0, on = false, wide = innerWidth > innerHeight, ended = false;
  let ac = null, src = null, t0 = 0, snd = startSound; const bufs = [], busy = [];
  const f = () => F[k];
  const paint = () => { try { f().draw(x, t); } catch (e) { tell({ film: 'error', text: String(e) }); } };
  const fit = () => { wide = innerWidth > innerHeight; $('mn').className = wide ? 'wide' : ''; const l = f().LAY[wide ? 'wide' : 'tall'], r = Math.min(1, cv.clientWidth * Math.min(devicePixelRatio || 1, 2) / l.W); cv.width = Math.round(l.W * r); cv.height = Math.round(l.H * r); x.__k = cv.width / l.W; x.__wide = wide; paint(); };
  const label = () => { $('sd').textContent = snd ? (busy[k] ? '준비 중' : '소리 끄기') : '소리 켜기'; $('sd').setAttribute('aria-pressed', snd); };
  const hush = () => { if (src) { try { src.stop(); } catch (e) {} src = null; } };
  const sing = () => { hush(); label(); const b = bufs[k]; if (!snd || !on || !b || t >= b.duration || ac.state !== 'running') return; src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); t0 = ac.currentTime + .03 - t; src.start(t0 + t, t); };
  const prep = async (n, slice) => { if (!F[n] || bufs[n] || busy[n]) return; busy[n] = 1; label(); try { const [a, b] = await SOUND.bake(F[n], 32000, slice), q = ac.createBuffer(2, a.length, 32000); q.copyToChannel(a, 0); q.copyToChannel(b, 1); bufs[n] = q; } catch (e) { tell({ film: 'nosound', text: String(e) }); } busy[n] = 0; if (n === k) sing(); };
  const wake = async () => { ac = ac || new AudioContext(); ac.onstatechange = () => (ac.state === 'running' ? sing() : hush()); await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 400))]); return ac.state === 'running'; };
  const play = (v) => { on = v; last = 0; $('pp').textContent = v ? '멈춤' : '재생'; sing(); };
  const pick = (n) => { k = n; t = 0; ended = false; hush(); [0, 1].forEach((i) => $('t' + i).setAttribute('aria-selected', i === k)); $('sk').max = f().DUR; $('sk').value = 0; fit(); if (snd && ac) prep(n, 12); label(); };
  const over = () => { play(false); ended = true; if (k === 0 && F[1]) setTimeout(() => { if (ended && k === 0) { pick(1); play(true); } }, 500); else setTimeout(() => ended && tell({ film: 'close' }), 900); };
  const loop = (now) => { if (on) { if (src) t = Math.max(0, ac.currentTime - t0); else if (last) t += Math.min(.1, (now - last) / 1000); last = now; if (t >= f().DUR) { t = f().DUR; paint(); $('sk').value = t; over(); } else { paint(); $('sk').value = t; if (k === 0 && snd && ac && bufs[0] && t > f().DUR - 25) prep(1, 4); } } requestAnimationFrame(loop); };
  const tap = () => { if (ended && !on) { t = 0; ended = false; } play(!on); };
  $('t0').disabled = !F[0]; $('t1').disabled = !F[1];
  $('t0').onclick = () => { pick(0); play(true); }; $('t1').onclick = () => { pick(1); play(true); };
  $('x').onclick = () => { play(false); tell({ film: 'close' }); }; $('pp').onclick = cv.onclick = tap;
  $('sk').oninput = () => { play(false); ended = false; t = +$('sk').value; paint(); };
  $('sd').onclick = async () => { snd = !snd; tell({ film: 'sound', on: snd }); if (snd) { await wake(); prep(k, 9); } sing(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $('x').click(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); tap(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && on) play(false); });
  addEventListener('resize', fit);
  (async () => {
    pick(k);
    const c = [...new Set(document.documentElement.dataset.chars || '가')].join('');
    await Promise.race([Promise.allSettled(['400 60px "Nanum Pen Script"', '900 60px "Noto Sans KR"', '900 60px "Noto Serif KR"'].map((q) => document.fonts.load(q, c))), new Promise((r) => setTimeout(r, 2500))]);
    fit();
    // 소리부터 준비하고 시작한다(길어도 3.5초). 브라우저가 막으면 소리 없이 시작하고 버튼으로 켠다
    if (snd) { if (await wake()) await Promise.race([prep(k, 40), new Promise((r) => setTimeout(r, 3500))]); else { snd = false; label(); } }
    tell({ film: 'ready' }); play(true); requestAnimationFrame(loop);
  })();
}

function html(films, lib, sound, piano, snd) {
  const js = (films.briefing ? films.briefing.js : '') + '\n' + (films.brief ? films.brief.js : '');
  const chars = [...new Set((js.match(/[가-힣0-9~:°!?.,%'·\- ]/g) || ['가']))].join('').replace(/["&<>]/g, '');
  const one = (s) => `<script>${safe(s)}<\/script>`;
  return `<!DOCTYPE html><html lang="ko" data-chars="${chars}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com"><meta name="viewport" content="width=device-width,initial-scale=1"><title>아침 영상</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&family=Noto+Sans+KR:wght@700;900&family=Noto+Serif+KR:wght@900&display=swap"><style>${CSS}</style></head><body>
<main id="mn"><nav role="tablist"><button id="t0" role="tab">브리핑</button><button id="t1" role="tab">브리프</button><button id="x">닫기</button></nav><canvas id="cv" role="img" aria-label="펭귄이 자막으로 진행하는 아침 영상"></canvas>
<div class="bar"><button id="pp">재생</button><button id="sd" aria-pressed="false">소리 켜기</button><input id="sk" type="range" min="0" max="60" step="0.05" value="0" aria-label="장면 이동"></div><small>피아노: Salamander Grand Piano, Alexander Holm (CC BY 3.0)</small></main>
${[lib, sound, piano].map(one).join('')}${films.briefing ? one(films.briefing.js) : ''}${films.brief ? one(films.brief.js) : ''}${one(`(${player})(${!!snd})`)}</body></html>`;
}

export function mountFilm({ nowMs }) {
  let data = null, box = null, opening = false;
  const root = document.documentElement, q = new URLSearchParams(location.search).get('date');
  async function load() {
    try {
      const r = await fetch('/api/film' + (q ? `?date=${encodeURIComponent(q)}` : ''), { cache: 'no-store', credentials: 'same-origin' });
      const d = r.ok ? await r.json() : null;
      if (d && d.films && (d.films.briefing || d.films.brief)) { data = d; root.dataset.film = '1'; }
    } catch {}
    return data;
  }
  const shut = (back) => { if (!box) return; const b = box; box = null; b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => b.remove()); if (back && history.state && history.state.film) history.back(); };
  async function open() {
    if (box || opening || !data) return;
    opening = true;
    try {
      const [lib, sound, piano] = await Promise.all(['lib', 'sound', 'piano'].map((n) => text(`/decide/film/${n}.js`)));
      box = document.createElement('div');
      box.className = 'film-ov'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '아침 영상');
      const fr = document.createElement('iframe');
      fr.setAttribute('sandbox', 'allow-scripts'); fr.allow = 'autoplay'; fr.title = '아침 영상';
      fr.srcdoc = html(data.films, lib, sound, piano, ls.get(SND) !== '0');
      box.append(fr); document.body.append(box);
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
      history.pushState({ ...history.state, film: 1 }, '');
      ls.set(DAY, data.date);
      fr.addEventListener('load', () => fr.focus());
    } catch { if (box) { box.remove(); box = null; } }
    opening = false;
  }
  addEventListener('message', (e) => {
    const fr = box && box.querySelector('iframe');
    if (!fr || e.source !== fr.contentWindow || !e.data) return;
    if (e.data.film === 'close') shut(true);
    else if (e.data.film === 'sound') ls.set(SND, e.data.on ? '1' : '0');
    else if (e.data.film === 'error') { console.warn('[film]', e.data.text); shut(true); }
  });
  addEventListener('popstate', () => shut(false));
  // 영상이 떠 있는 동안 뒤의 WS 키(←/→·1·2·3)는 막고 Esc 로 닫는다
  addEventListener('keydown', (e) => { if (!box) return; e.stopImmediatePropagation(); if (e.key === 'Escape') shut(true); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act="film"]')) open(); });
  // PIN 오프닝·부팅 화면이 걷힌 뒤에
  const clear = () => !root.dataset.lock && !root.classList.contains('sab-booting');
  const opened = new Promise((r) => { if (clear()) return r(); const mo = new MutationObserver(() => { if (clear()) { mo.disconnect(); r(); } }); mo.observe(root, { attributes: true, attributeFilter: ['data-lock', 'class'] }); });
  (async () => {
    await load();
    await opened;
    if (data && shouldAuto(nowMs(), data.date, ls.get(DAY)) && !matchMedia('(prefers-reduced-motion: reduce)').matches) open();
  })();
  // 켜 둔 채 새 영상이 들어오면 '영상 보기'가 새것을 튼다(저절로 띄우지는 않는다)
  setInterval(() => { if (!document.hidden && !box) load(); }, 10 * 60e3);
  return { open };
}
