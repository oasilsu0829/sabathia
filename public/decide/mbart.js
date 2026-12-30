// Morning Brief 에서 사진이 없는(또는 못 불러온) 기사에 쓰는 그래픽 10종(2026-12-29 사용자 요청). '먹': 검은 바탕, 회색 면, 망점. 색·흐림·빗금 없음.
// 800×800 그림을 화면에 맞춰 잘라 쓴다(폰은 가운데 800×520쯤만 보임) → 중요한 모양은 y 150–650 안에 둔다.
const A = '#d4d4d4', B = '#8a8a8a', C = '#3a3a3a', K = '#000';
const S = 16, LV = 8, clamp = (v) => Math.max(0, Math.min(1, v));

// 망점: 자리마다 밝기 t(x,y) 0–1 을 점 크기로. 크기 여덟 단계로 묶어 길이 0인 둥근 선으로 그린다(점마다 원을 만들지 않아 가볍다)
function dots(t, col = A) {
  const lv = Array.from({ length: LV + 1 }, () => '');
  for (let r = 0, y = 0; y <= 800; y += S / 2, r++) for (let x = r % 2 ? S / 2 : 0; x <= 800; x += S) {
    const n = Math.round(clamp(t(x, y)) * LV);
    if (n) lv[n] += `M${x} ${y}h0`;
  }
  return `<g stroke="${col}" stroke-linecap="round" fill="none">${lv.map((d, n) => (d ? `<path stroke-width="${(n / LV * S * 0.74).toFixed(1)}" d="${d}"/>` : '')).join('')}</g>`;
}
const circle = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const ring = (x, y, r, w, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const hexa = (x, y, r) => Array.from({ length: 6 }, (_, i) => `${(x + r * Math.sin(i * Math.PI / 3)).toFixed(1)},${(y - r * Math.cos(i * Math.PI / 3)).toFixed(1)}`).join(' ');
const inC = (x, y, a, b, r) => Math.hypot(x - a, y - b) < r;

export const ARTS = [
  // 1 구: 왼쪽 위에서 빛을 받는 공
  () => dots((x, y) => (inC(x, y, 400, 400, 232) ? 1.05 - Math.hypot(x - 320, y - 310) / 330 : 0)) + ring(400, 400, 246, 3, B),
  // 2 산: 망점 하늘 앞의 두 봉우리
  () => dots((x, y) => (y < 560 ? (y - 90) / 620 : 0), B) + circle(585, 235, 58, A) + `<path d="M-40 800L290 250L620 800Z" fill="${C}"/><path d="M290 250L372 387L318 420L276 380L224 360Z" fill="${A}"/><path d="M330 800L590 400L860 800Z" fill="${K}" stroke="${B}" stroke-width="3"/>`,
  // 3 물결
  () => dots((x, y) => 0.5 + 0.55 * Math.sin((y + 46 * Math.sin(x / 118)) / 38)),
  // 4 어긋난 고리
  () => [[290, 26, C], [226, 34, B], [154, 30, C]].map(([r, w, c], i) => ring(400 + i * 22, 400, r, w, c)).join('') + circle(488, 400, 74, A),
  // 5 갈라진 원: 반쪽은 면, 반쪽은 망점
  () => `<path d="M392 150A220 220 0 0 0 392 590Z" fill="${A}"/>` + dots((x, y) => (x > 408 && inC(x, y, 408, 430, 220) ? 1 - (x - 408) / 290 : 0)),
  // 6 계단
  () => [0, 1, 2, 3, 4].map((i) => `<path d="M${i * 160} ${600 - i * 95}h160V800h-160z" fill="${[C, '#505050', '#6b6b6b', B, A][i]}"/>`).join('') + dots((x, y) => (inC(x, y, 180, 290, 104) ? 0.75 : 0)),
  // 7 겹친 두 원
  () => dots((x, y) => (inC(x, y, 290, 400, 200) && !inC(x, y, 510, 400, 200) ? 0.62 : 0)) + `<path d="M400 233A200 200 0 0 1 400 567A200 200 0 0 1 400 233Z" fill="${A}"/>` + ring(510, 400, 198, 4, B),
  // 8 벌집
  () => { const q = 92, w = q * Math.sqrt(3); let o = ''; for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) { const x = 400 + c * w + (r % 2 ? w / 2 : 0), y = 400 + r * q * 1.5, k = r === 0 && c === 0 ? 2 : (r === -1 && c === 0) || (r === 1 && c === -1) || (r === 0 && c === 2) ? 1 : 0; o += `<polygon points="${hexa(x, y, q - 7)}" fill="${k === 2 ? A : k ? C : 'none'}" stroke="${k === 2 ? A : C}" stroke-width="3"/>`; } return o; },
  // 9 궤도
  () => [[330, 104], [330, 104], [330, 104]].map(([a, b], i) => `<ellipse cx="400" cy="400" rx="${a}" ry="${b}" transform="rotate(${i * 60 - 30} 400 400)" fill="none" stroke="${[B, C, C][i]}" stroke-width="5"/>`).join('') + circle(400, 400, 66, A) + circle(686, 235, 24, A) + circle(400, 70, 18, B) + circle(114, 235, 16, B) + circle(230, 516, 20, B),
  // 10 씨앗: 해바라기 씨처럼 도는 점
  () => { const lv = {}; for (let i = 3; i < 420; i++) { const a = i * 2.399963, r = 17.4 * Math.sqrt(i), w = (4 + r / 21).toFixed(0); lv[w] = (lv[w] || '') + `M${(400 + r * Math.cos(a)).toFixed(0)} ${(400 + r * Math.sin(a)).toFixed(0)}h0`; } return `<g stroke="${A}" stroke-linecap="round">${Object.entries(lv).map(([w, d]) => `<path stroke-width="${w}" d="${d}"/>`).join('')}</g>`; },
];

export function shuffle(n, rnd = Math.random) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// WS를 열 때 한 번 섞는다: 열 때마다 달라지고, 한 호 안에서는 겹치지 않고, 뒤에서 다시 그려도 그대로다
const order = shuffle(ARTS.length);
export const artFor = (i) => `<svg class="mb-art" viewBox="0 0 800 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ARTS[order[i % order.length]]()}</svg>`;
