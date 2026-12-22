// WS 오늘 슬라이드 맨 위 그림(2026-12-22 다시 그림). 창가 책상 방 한 장면인데, 지금 일정에 따라 장면이 바뀐다.
//   아침(첫 일정 전) · 학교 · 학원 · 자습(계획·시험 일정) · 빈 시간 · 밤 — 창밖 풍경, 하늘색, 책상 위 물건이 장면마다 다르다.
//   날씨(브리프 글의 낱말)는 창밖에 겹친다: 구름 · 비 · 눈. 벽시계는 지금 시각을 가리킨다.
// 처음 그림(2026-12-20 시안 '브리프 그림' Art-1~5)의 창가 책상 구도를 이어받아, 사용자 요청('더 유기적이고 디테일 있고 다양하게')으로 넓혔다.
// 색은 종이 디자인(잉크 #141414 · 바하마 블루 #026395 · 옅은 색면). 움직임은 작은 SVG 안의 transform·opacity만,
// 지금 슬라이드가 아니거나 화면 밖이거나 '동작 줄이기'면 멈춘다(ws.html .art CSS). sceneFor·pickScene 은 순수 함수라 test/brief.mjs 가 확인한다.

const INK = '#141414', BLUE = '#026395', PAPER = '#fbfaf6', SOFT = '#e6e1d6', LIGHT = '#f3e3b0';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 고르기 ----------
// 날씨: 브리프 글에서 낱말을 찾는다(따로 날씨 칸이 없어서). 비·눈이 먼저, 그다음 흐림, 그 밖은 맑음
const RE = {
  snow: /눈\s*(이|이\s*와|이\s*옴|소식|송이|발|예보)|함박눈|진눈깨비|강설|폭설|snow/i,
  rain: /비\s*(가|가\s*와|소식|예보|옴|와요|올)|소나기|강수|우산|빗|장맛비|rain|shower/i,
  cloud: /흐림|흐리|흐려|구름\s*(많|낀)|cloud|overcast/i,
};
export function weatherOf(text) {
  const t = String(text || '').replace(/[*_`~#>]/g, '');
  return RE.snow.test(t) ? 'snow' : RE.rain.test(t) ? 'rain' : RE.cloud.test(t) ? 'cloud' : 'clear';
}
// 예전 이름(테스트·호환): 날씨 + 해가 없을 때(18시~7시)는 night
export function pickScene(text, hour) {
  const w = weatherOf(text);
  if (w === 'snow' || w === 'rain') return w;
  return hour < 7 || hour >= 18 ? 'night' : w;
}

const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
function span(e) {
  const s = toMin(e.start); if (s == null) return null;
  let en = toMin(e.end); if (en == null || en <= s) en = s + 60;
  return [s, en];
}
const KIND_SCENE = { school: 'school', academy: 'academy', plan: 'study', exam: 'study' };
export const SCENE_NAME = { morning: '아침', school: '학교', academy: '학원', study: '자습', free: '빈 시간', night: '밤' };

// 지금 장면: 진행 중인 일정(여럿이면 가장 늦게 시작한 것)의 종류 → 없으면 시각과 다음 일정으로
// 돌려주는 값: { scene, now: 진행 중 일정, next: 다음 일정, left: 진행 중 일정 끝까지 분, until: 다음 일정까지 분 }
export function sceneFor(events, nowMin) {
  const timed = (events || []).map((e) => ({ e, sp: span(e) })).filter((x) => x.sp);
  const cur = timed.filter((x) => x.sp[0] <= nowMin && nowMin < x.sp[1]).sort((a, b) => b.sp[0] - a.sp[0])[0];
  const nxt = timed.filter((x) => x.sp[0] > nowMin).sort((a, b) => a.sp[0] - b.sp[0])[0];
  const first = timed.map((x) => x.sp[0]).sort((a, b) => a - b)[0];
  let scene;
  if (cur) scene = KIND_SCENE[cur.e.kind] || 'free';
  else if (nowMin < 6 * 60 || nowMin >= 23 * 60) scene = 'night';
  else if (nowMin < 10 * 60 && (first == null || nowMin < first)) scene = 'morning';
  else if (nowMin >= 21 * 60 && !nxt) scene = 'night';
  else scene = 'free';
  return {
    scene,
    now: cur ? cur.e : null,
    next: nxt ? nxt.e : null,
    left: cur ? cur.sp[1] - nowMin : null,
    until: nxt ? nxt.sp[0] - nowMin : null,
  };
}
export const durTxt = (m) => (m == null ? '' : m < 60 ? `${m}분` : m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m / 60}시간`);

// 그림 아래 한 줄: 무엇을 하는 중이고 얼마나 남았는지, 아니면 다음 일정까지
export function caption(s) {
  const name = (e) => esc(String(e.title || '').replace(/^\[[^\]]*\]\s*/, ''));
  if (s.now) return `<b>${name(s.now)}</b><span>${s.now.end ? `${esc(s.now.end)}까지 · ` : ''}${durTxt(s.left)} 남음</span>`;
  if (s.next) return `<b>${SCENE_NAME[s.scene]}</b><span>다음 ${name(s.next)} ${esc(s.next.start)} · ${durTxt(s.until)} 뒤</span>`;
  return `<b>${SCENE_NAME[s.scene]}</b><span>오늘 남은 일정 없음</span>`;
}

// ---------- 그리기 ----------
// 하늘: 장면·날씨에 따라
function sky(scene, w) {
  if (scene === 'night') return '#22303f';
  if (w === 'rain') return '#b7c7d2';
  if (w === 'snow') return '#c9d4dd';
  if (scene === 'morning') return '#f3dcc0';
  if (scene === 'academy') return '#e8c9ad'; // 학원은 보통 저녁
  return w === 'cloud' ? '#dde2e6' : '#cfe5f0';
}

// 창밖 풍경
const VIEW = {
  hills: `<path d="M206 98 Q236 86 266 94 Q298 82 334 92 V114 H206Z" fill="#a9cfe0"/><path d="M206 106 Q250 98 290 104 Q316 100 334 104 V114 H206Z" fill="#8fc0d6"/>`,
  sunrise: `<circle cx="300" cy="96" r="13" fill="#e9a36b"/><path d="M206 98 Q236 88 266 95 Q298 86 334 94 V114 H206Z" fill="#d9b8a0"/>
    <g class="a-bd"><path d="M232 46 q4 -4 8 0 q4 -4 8 0" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/><path d="M252 38 q3 -3 6 0 q3 -3 6 0" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/></g>`,
  sun: `<g class="a-sp"><path d="M298 30 V36 M298 64 V70 M278 50 H284 M312 50 H318 M284 36 L288 40 M308 60 L312 64 M312 36 L308 40 M288 60 L284 64" stroke="${BLUE}" stroke-width="2" stroke-linecap="round"/></g><circle cx="298" cy="50" r="11" fill="${BLUE}"/>`,
  school: `<path d="M206 104 H334 V114 H206Z" fill="#a9cfe0"/>
    <rect x="226" y="62" width="88" height="44" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>
    <path d="M222 62 L270 46 L318 62" fill="${SOFT}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="270" cy="56" r="4" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/><path d="M270 54 V56 H271.5" stroke="${INK}" stroke-width="1" fill="none"/>
    ${[234, 250, 282, 298].map((x) => `<rect x="${x}" y="70" width="10" height="9" fill="#cfe5f0" stroke="${INK}" stroke-width="1"/><rect x="${x}" y="86" width="10" height="9" fill="#cfe5f0" stroke="${INK}" stroke-width="1"/>`).join('')}
    <rect x="264" y="88" width="12" height="18" fill="${SOFT}" stroke="${INK}" stroke-width="1.2"/>
    <path d="M320 106 V70" stroke="${INK}" stroke-width="1.3"/><path class="a-fl" d="M320 70 h12 l-3 4 l3 4 h-12Z" fill="${BLUE}"/>`,
  city: `${[[208, 70, 22], [232, 58, 18], [252, 76, 24], [278, 52, 20], [300, 66, 16], [318, 60, 18]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${114 - y}" fill="#4f6577"/>`).join('')}
    ${[[212, 76], [218, 86], [236, 64], [242, 80], [256, 84], [264, 92], [282, 60], [288, 74], [304, 72], [322, 68], [326, 84], [214, 96], [290, 96]].map(([x, y], i) => `<rect class="a-tw" style="animation-delay:${((i * 0.37) % 2.6).toFixed(2)}s" x="${x}" y="${y}" width="4" height="5" fill="${LIGHT}"/>`).join('')}
    <g class="a-bus"><rect x="190" y="100" width="34" height="11" rx="3" fill="${BLUE}"/><rect x="194" y="102" width="6" height="4" fill="#cfe5f0"/><rect x="203" y="102" width="6" height="4" fill="#cfe5f0"/><rect x="212" y="102" width="6" height="4" fill="#cfe5f0"/></g>`,
  night: `<path d="M314 30 A13 13 0 1 0 320 54 A10 10 0 1 1 314 30Z" fill="${PAPER}"/>
    ${[[220, 30, 0], [244, 48, 1], [266, 26, 0.5], [232, 78, 1.6], [286, 70, 2.1], [300, 90, 0.8], [256, 96, 1.3]].map(([x, y, d]) => `<circle class="a-tw" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="1.4" fill="${PAPER}"/>`).join('')}
    <path d="M206 102 Q240 94 270 100 Q300 92 334 98 V114 H206Z" fill="#17212c"/>`,
};

const cloud = (x, y, s, delay = 0) => `<g class="a-dr" style="animation-delay:${delay}s"><g transform="translate(${x} ${y}) scale(${s})"><path d="M0 18 Q0 8 10 8 Q14 0 24 2 Q32 -4 40 4 Q50 4 50 14 Q50 22 42 22 H6 Q0 22 0 18 Z" fill="#fff" stroke="${INK}" stroke-width="1.4"/></g></g>`;
const drops = (dl) => `<g class="a-rn" style="animation-delay:${dl}s">${[[214, 40], [230, 58], [246, 34], [262, 62], [278, 44], [294, 66], [310, 38], [326, 56], [222, 86], [254, 92], [286, 88], [318, 84]].map(([x, y]) => `<path d="M${x} ${y} l-3 9" stroke="${BLUE}" stroke-width="1.5" stroke-linecap="round"/>`).join('')}</g>`;
const flakes = (dl) => `<g class="a-sn" style="animation-delay:${dl}s">${[[214, 32, 2], [236, 50, 1.5], [258, 28, 2.2], [280, 56, 1.6], [302, 36, 2], [324, 52, 1.5], [226, 78, 1.8], [270, 84, 2], [312, 80, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width=".6"/>`).join('')}</g>`;
function weatherLayer(w) {
  if (w === 'rain') return cloud(196, 20, 1.1, -6) + drops(0) + drops(-0.45);
  if (w === 'snow') return flakes(0) + flakes(-3.5) + `<path d="M206 108 Q250 100 290 106 Q316 102 334 106 V114 H206Z" fill="#fff"/>`;
  if (w === 'cloud') return cloud(190, 26, 1) + cloud(190, 58, 0.7, -9);
  return cloud(190, 22, 0.6, -4);
}

// 책상 위(왼쪽 10~190) 물건: 장면마다 다르다
const steam = (x, y) => `<path class="a-st" d="M${x} ${y} q-4 -6 1 -12" fill="none" stroke="#8a8a85" stroke-width="1.5" stroke-linecap="round"/><path class="a-st" style="animation-delay:1.4s" d="M${x + 8} ${y} q-4 -7 1 -14" fill="none" stroke="#8a8a85" stroke-width="1.5" stroke-linecap="round"/>`;
const mug = (x, hot = true) => `<path d="M${x} 120 H${x + 20} V136 Q${x + 20} 140 ${x + 16} 140 H${x + 4} Q${x} 140 ${x} 136Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M${x + 20} 124 Q${x + 28} 124 ${x + 28} 130 Q${x + 28} 136 ${x + 20} 136" fill="none" stroke="${INK}" stroke-width="1.8"/>${hot ? steam(x + 6, 114) : ''}`;
const books = (x) => `<rect x="${x}" y="126" width="70" height="14" rx="1.5" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M${x + 8} 131 H${x + 60} M${x + 8} 135 H${x + 44}" stroke="#9c9a94" stroke-width="1.2"/><rect x="${x + 6}" y="114" width="60" height="12" rx="1.5" fill="${BLUE}" stroke="${INK}" stroke-width="1.8"/><rect x="${x + 2}" y="104" width="52" height="10" rx="1.5" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/>`;
const DESK = {
  morning: `${books(14)}
    <g transform="translate(104 118)"><circle cx="11" cy="11" r="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M11 5 V11 L15 13" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M3 3 l-3 -3 M19 3 l3 -3" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M5 20 l-2 2 M17 20 l2 2" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>
    ${mug(146)}`,
  school: `<rect x="18" y="122" width="56" height="18" rx="2" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/><path d="M18 128 H74" stroke="${INK}" stroke-width="1.2"/>
    <g transform="translate(90 112)"><path d="M0 28 L4 4 H20 L24 28Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 4 L5 -8 M12 4 V-10 M16 4 L19 -7" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="-12" r="1.6" fill="${BLUE}"/></g>
    <g transform="translate(134 82) rotate(-4)"><rect width="20" height="20" fill="#cfe5f0" stroke="${INK}" stroke-width="1.2"/><path d="M4 7 H16 M4 12 H13" stroke="${INK}" stroke-width="1"/></g>
    <g transform="translate(160 88) rotate(5)"><rect width="18" height="18" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/><path d="M4 7 H14 M4 11 H10" stroke="${INK}" stroke-width="1"/></g>
    ${mug(150, false)}`,
  academy: `<path d="M24 60 H52" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M30 60 q0 8 6 8" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><path d="M42 60 q0 8 6 8" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="22" y="126" width="64" height="14" rx="1.5" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M30 133 H78" stroke="#9c9a94" stroke-width="1.2"/>
    <g transform="translate(100 116)"><rect width="22" height="24" rx="2" fill="${SOFT}" stroke="${INK}" stroke-width="1.6"/><rect x="4" y="3" width="14" height="6" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${4 + c * 5}" y="${12 + r * 4}" width="3" height="2.5" fill="${INK}"/>`).join('')).join('')}</g>
    <path d="M140 140 L146 130 H178 L184 140Z" fill="${SOFT}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle class="a-bl" cx="162" cy="135" r="1.8" fill="${BLUE}"/>`,
  study: `<path class="a-gl" d="M182 96 L128 140 H196 Z" fill="${LIGHT}" opacity=".6"/>
    <path d="M150 140 h24" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><path d="M162 140 L150 104 L176 86" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M168 80 L190 92 L182 98 Z" fill="${INK}"/>
    <path d="M24 126 L74 122 L124 126 L124 140 L74 137 L24 140Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M74 122 V137" stroke="${INK}" stroke-width="1.2"/>
    <path class="a-wr" d="M82 128 H116 M82 132 H112" stroke="${BLUE}" stroke-width="1.3" stroke-linecap="round" pathLength="1"/>
    <path d="M32 129 H66 M32 133 H60" stroke="#9c9a94" stroke-width="1.2"/>
    <g class="a-pn"><path d="M112 124 l8 -14 l3 2 l-8 14 z" fill="${BLUE}" stroke="${INK}" stroke-width="1"/></g>`,
  free: `<g transform="translate(18 118)"><rect width="78" height="22" rx="2" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/>
      <g transform="translate(30 9) scale(1 .28)"><circle r="27" fill="#3a3a3a"/><g class="a-rc"><circle r="26" fill="${INK}"/><circle r="20" fill="none" stroke="#4a4a4a" stroke-width=".8" vector-effect="non-scaling-stroke"/><circle r="14" fill="none" stroke="#4a4a4a" stroke-width=".8" vector-effect="non-scaling-stroke"/><path d="M0 -24 A24 24 0 0 1 17 -17" fill="none" stroke="#8a8a8a" stroke-width="1.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="M0 24 A24 24 0 0 1 -17 17" fill="none" stroke="#6a6a6a" stroke-width="1.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle r="7" fill="${BLUE}"/><circle cx="3.5" cy="0" r="1.6" fill="${PAPER}"/></g><circle r="1.3" fill="${PAPER}"/></g>
      <path d="M70 2 L66 10 L52 12" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="70" cy="2" r="2.5" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/></g>
    <g class="a-nt"><path d="M60 102 v-10 l8 -2 v10" fill="none" stroke="${INK}" stroke-width="1.4"/><circle cx="58" cy="102" r="2.4" fill="${INK}"/><circle cx="66" cy="100" r="2.4" fill="${INK}"/></g>
    <g class="a-nt" style="animation-delay:1.6s"><path d="M88 98 v-9" stroke="${INK}" stroke-width="1.4"/><circle cx="86" cy="98" r="2.3" fill="${BLUE}"/></g>
    <path d="M118 140 q0 -18 12 -20 q12 2 12 20" fill="none" stroke="${INK}" stroke-width="2"/><rect x="114" y="128" width="8" height="12" rx="3" fill="${BLUE}" stroke="${INK}" stroke-width="1.4"/><rect x="138" y="128" width="8" height="12" rx="3" fill="${BLUE}" stroke="${INK}" stroke-width="1.4"/>
    ${mug(158)}`,
  night: `<path d="M0 118 H70 Q78 118 78 126 V140 H0Z" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/><path d="M6 118 Q14 108 30 110 Q44 112 46 118" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/>
    <g class="a-zz"><text x="54" y="100" font-family="Archivo Black,Arial Black,sans-serif" font-size="11" fill="${INK}">z</text></g><g class="a-zz" style="animation-delay:1.2s"><text x="62" y="92" font-family="Archivo Black,Arial Black,sans-serif" font-size="8" fill="${INK}">z</text></g>
    <path d="M104 140 L110 128 H154 L160 140Z" fill="${SOFT}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><rect x="112" y="104" width="40" height="24" rx="1.5" fill="#2a3644" stroke="${INK}" stroke-width="1.8"/><circle class="a-bl" cx="132" cy="134" r="1.6" fill="${BLUE}"/>
    <path d="M172 140 h14 M179 140 V112" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M170 112 H188 L184 102 H174Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`,
};

// 벽(창 왼쪽): 시계가 지금 시각을 가리킨다
// 바늘 각도는 handAngles()로 따로 구해 brief.js 가 1분마다 바늘만 돌린다(그림 전체를 다시 그리면 움직임이 처음부터 다시 시작해서)
export const handAngles = (nowMin) => ({ h: +(((nowMin / 60) % 12) * 30).toFixed(1), m: (nowMin % 60) * 6 });
function clock(nowMin) {
  const { h, m } = handAngles(nowMin);
  return `<g transform="translate(112 40)"><circle r="14" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/>${[0, 90, 180, 270].map((a) => `<path d="M0 -11 V-9" stroke="${INK}" stroke-width="1.2" transform="rotate(${a})"/>`).join('')}<path data-hand="h" d="M0 0 V-7" stroke="${INK}" stroke-width="2" stroke-linecap="round" transform="rotate(${h})"/><path data-hand="m" d="M0 0 V-10" stroke="${BLUE}" stroke-width="1.4" stroke-linecap="round" transform="rotate(${m})"/><circle r="1.6" fill="${INK}"/></g>`;
}

const LABEL = {
  morning: '아침, 창밖으로 해가 뜨고 책상 위 머그컵에서 김이 오른다',
  school: '학교에 간 시간, 창밖에 학교 건물과 깃발이 보인다',
  academy: '학원에 간 저녁, 창밖 도시에 불이 켜지고 버스가 지나간다',
  study: '자습 시간, 스탠드 불빛 아래 공책에 글씨가 써진다',
  free: '빈 시간, 레코드판이 돌고 음표가 떠오른다',
  night: '밤, 창밖에 달과 별, 침대에서 잠이 든다',
};

export function art(scene, weather = 'clear', nowMin = 9 * 60) {
  const s = DESK[scene] ? scene : 'free';
  const view = s === 'night' ? VIEW.night : s === 'school' ? VIEW.school : s === 'academy' ? VIEW.city
    : s === 'morning' ? VIEW.sunrise : (weather === 'clear' ? VIEW.sun : '') + VIEW.hills;
  const wx = s === 'night' ? (weather === 'rain' ? drops(0) : weather === 'snow' ? flakes(0) : '') : weatherLayer(weather);
  return `<svg class="art" role="img" aria-label="${LABEL[s]}" viewBox="0 0 360 160" preserveAspectRatio="xMidYMax meet">
  <defs><clipPath id="artwin"><rect x="206" y="18" width="128" height="96"/></clipPath></defs>
  <rect x="206" y="18" width="128" height="96" fill="${sky(s, weather)}"/>
  <g clip-path="url(#artwin)">${view}${wx}</g>
  <rect x="206" y="18" width="128" height="96" fill="none" stroke="${INK}" stroke-width="2"/><path d="M270 18 V114 M206 66 H334" stroke="${INK}" stroke-width="2"/>
  <path d="M190 10 H348" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  <path class="a-cu" d="M196 10 C190 40 204 72 194 112 H206 C210 72 200 40 208 10Z" fill="${SOFT}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M198 114 H342" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  <g class="a-lf"><path d="M320 102 Q312 88 316 80 Q322 90 320 102Z" fill="#7fae8a" stroke="${INK}" stroke-width="1.2"/><path d="M322 102 Q330 90 338 90 Q334 100 322 102Z" fill="#9cc7a5" stroke="${INK}" stroke-width="1.2"/><path d="M321 102 Q326 86 324 76" fill="none" stroke="${INK}" stroke-width="1.2"/></g>
  <path d="M312 114 L314 102 H330 L332 114Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  ${clock(nowMin)}
  ${DESK[s]}
  <path d="M0 140 H360" stroke="${INK}" stroke-width="2.2"/><path d="M8 147 H352" stroke="rgba(20,20,20,.15)" stroke-width="1"/>
</svg>`;
}
export const SCENES = Object.keys(DESK);
