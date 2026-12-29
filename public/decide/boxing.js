// Daily-boxing 빈 시간 계산(2026-12-29). 화면(box.js)과 검사(test/boxing.mjs)가 함께 쓴다.
// 하루 08:00~23:00에서 일정(장소가 있으면 이동 앞뒤 20분), 점심 12:30~13:30, 저녁 18:00~18:30을 빼고,
// 30분이 안 되는 틈은 버리고, 2시간 넘는 틈은 1시간 반씩 나눈다. 오늘이면 지금(10분 단위 올림)부터.
export const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const OPT = { from: 480, to: 1380, meals: [[750, 810], [1080, 1110]], pad: 20, min: 30, max: 120, chunk: 90 };

// 일정 [{start,end,location,title}] → 바쁜 구간 [[s,e]]
export function busyOf(events, o = OPT) {
  const out = [];
  for (const e of events) {
    const s = toMin(e.start); if (s == null) continue;          // 종일 일정은 시간을 막지 않는다
    let en = toMin(e.end); if (en == null || en <= s) en = s + 60;
    const p = e.location ? o.pad : 0;
    out.push([s - p, en + p]);
  }
  return out;
}

export function freeSlots(events, { now = null, ...rest } = {}) {
  const o = { ...OPT, ...rest };
  const busy = [...busyOf(events, o), ...o.meals];
  if (now != null) busy.push([0, Math.ceil(now / 10) * 10]);
  busy.sort((a, b) => a[0] - b[0]);
  const free = []; let t = o.from;
  for (const [a, b] of busy) {
    if (b <= t) continue;
    if (a > t) free.push([t, Math.min(a, o.to)]);
    t = Math.max(t, b);
    if (t >= o.to) break;
  }
  if (t < o.to) free.push([t, o.to]);
  const out = [];
  for (let [a, b] of free) {
    if (b - a < o.min) continue;
    while (b - a > o.max) { out.push([a, a + o.chunk]); a += o.chunk; }
    if (b - a >= o.min) out.push([a, b]);
  }
  return out;
}

// 칸 안 블록들의 실제 시각: 칸 시작부터 책 순서대로 이어 붙인다 → { id: {start, end} }
export function placedTimes(books, place, slots) {
  const out = {};
  for (const [a] of slots) {
    let t = a;
    for (const b of books) if (place[b.id] === hm(a)) { out[b.id] = { start: hm(t), end: hm(Math.min(t + b.est, 1439)) }; t += b.est; }
  }
  return out;
}

// 캘린더에 넘긴 것(sent: {id:{start,end}})과 지금 놓인 것의 차이 → Confirm에 보낼 목록
export function diff(books, times, sent) {
  const items = [];
  for (const b of books) {
    const a = sent[b.id], n = times[b.id];
    if (n && (!a || a.start !== n.start || a.end !== n.end)) items.push({ op: 'put', book: b.id, title: b.name, start: n.start, end: n.end, note: b.now || '' });
    else if (!n && a) items.push({ op: 'del', book: b.id });
  }
  return items;
}
