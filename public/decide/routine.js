// 아침 루틴(2026-12-25). 방학 평일(12/29~3/2) 아침 순서를 보여 주기만 한다. 체크·입력 없음.
// 지금 시각으로 지금 단계를 밝게 하고, 다음 단계까지 남은 시간을 센다. 루틴은 사용자가 정한 그대로다.
import { toMin, kstHM } from './brief.js';

export const ROUTINE = [
  { t: '08:00', tag: 'WAKE', title: '기상', note: '폰 대신 물 한 잔, 햇빛 보기' },
  { t: '08:05', tag: 'BODY', title: '팔굽혀 펴기 10개', note: '스트레칭 5분' },
  { t: '08:15', tag: 'READY', title: '씻고 옷 갈아입기', note: '' },
  { t: '08:35', tag: 'READ', title: '아침 먹으며 Morning Brief', note: 'WS 브리프 맨 아래' },
  { t: '09:00', tag: 'PLAN', title: '오늘 꼭 끝낼 일 3개', note: 'WS 브리프 보고 종이에 적기' },
  { t: '09:15', tag: 'WEEK', title: '주간 보드 확인', note: "WS '이번 주'" },
  { t: '09:40', tag: 'GO', title: '스카로 출발', note: '도착하면 강기분 예습' },
];
export const FROM = '2026-12-29', TO = '2027-03-02';
const LAST_END = toMin('10:30'); // 출발 단계는 10:30까지 지금 단계로 둔다

const KSTD = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const KSTW = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const left = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60 ? (m % 60) + '분' : ''}`.trim() : `${m}분`);

// 오늘이 루틴 날인지: 방학 기간 안의 월~금
export function dayKind(ms) {
  const d = KSTD.format(new Date(ms)), w = KSTW.format(new Date(ms));
  if (d < FROM) return 'before';
  if (d > TO) return 'after';
  return w === 'Sat' || w === 'Sun' ? 'weekend' : 'on';
}

// 지금 단계 번호(-1: 시작 전, ROUTINE.length: 끝)
export function stepAt(min) {
  const ts = ROUTINE.map((r) => toMin(r.t));
  if (min < ts[0]) return -1;
  if (min >= LAST_END) return ROUTINE.length;
  let i = 0; while (i + 1 < ts.length && min >= ts[i + 1]) i++;
  return i;
}

export function renderRoutine(el, ms) {
  const kind = dayKind(ms), min = toMin(kstHM(ms));
  const ts = ROUTINE.map((r) => toMin(r.t));
  const live = kind === 'on';
  const i = live ? stepAt(min) : -2;
  const a = ts[0], b = LAST_END, pct = live ? Math.max(0, Math.min(1, (min - a) / (b - a))) : 0;

  // 왼쪽 큰 글씨: 지금 무엇을 하는지
  let kick, big, sub, nextLine = '';
  if (kind === 'before') { kick = 'STARTS 12.29'; big = '08:00'; sub = '방학 평일 아침 루틴은 12월 29일 월요일부터예요.'; }
  else if (kind === 'after') { kick = 'DONE'; big = '방학 끝'; sub = '방학 아침 루틴은 3월 2일까지였어요.'; }
  else if (kind === 'weekend') { kick = 'WEEKEND'; big = '쉬는 날'; sub = '주말엔 루틴이 없어요. 월요일 8:00에 다시 시작해요.'; }
  else if (i === -1) { kick = 'STARTS IN ' + left(a - min).toUpperCase(); big = '08:00'; sub = '물 한 잔, 햇빛부터. 폰은 나중에.'; }
  else if (i === ROUTINE.length) { kick = 'MORNING DONE'; big = '출발 완료'; sub = '스카에서 강기분 예습 중이면 오늘 아침은 끝났어요.'; }
  else {
    const r = ROUTINE[i], end = i + 1 < ts.length ? ts[i + 1] : LAST_END;
    kick = `NOW · ${r.tag}`; big = esc(r.title); sub = esc(r.note);
    if (i + 1 < ROUTINE.length) nextLine = `<p class="rt-next"><span class="num">${left(end - min)} 뒤</span> ${esc(ROUTINE[i + 1].title)}</p>`;
  }

  const rows = ROUTINE.map((r, k) => {
    const end = k + 1 < ts.length ? ts[k + 1] : LAST_END;
    const st = !live ? '' : k < i ? ' done' : k === i ? ' on' : '';
    const dur = end - ts[k];
    return `<li class="rt-row${st}"><span class="rt-t num">${esc(r.t.replace(/^0/, ''))}</span><span class="rt-tag">${esc(r.tag)}</span><span class="rt-body"><b>${esc(r.title)}</b>${r.note ? `<em>${esc(r.note)}</em>` : ''}</span><span class="rt-d num">${k + 1 < ts.length ? dur + '분' : ''}</span></li>`;
  }).join('');

  el.innerHTML = `<div class="rt">
    <div class="rt-hero">
      <p class="rt-kick">MORNING PROTOCOL · 방학 평일</p>
      <p class="rt-state">${kick}</p>
      <h2 class="rt-big">${big}</h2>
      <p class="rt-sub">${sub}</p>
      ${nextLine}
      <div class="rt-bar" aria-hidden="true"><i style="width:${(pct * 100).toFixed(1)}%"></i>${ts.map((t) => `<s style="left:${(((t - a) / (b - a)) * 100).toFixed(1)}%"></s>`).join('')}</div>
      <div class="rt-axis num"><span>8:00</span><span>9:40 출발</span></div>
    </div>
    <ol class="rt-list">${rows}</ol>
  </div>`;
}

export function mountRoutine({ el, nowMs }) {
  let last = '';
  const draw = () => {
    const ms = nowMs(), key = dayKind(ms) + stepAt(toMin(kstHM(ms))) + kstHM(ms);
    if (key === last) return; last = key;
    renderRoutine(el, ms);
  };
  draw();
  return { draw };
}
