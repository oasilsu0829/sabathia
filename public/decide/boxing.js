// Daily-boxing 빈 시간 계산(2026-12-29). 화면(box.js)과 검사(test/boxing.mjs)가 함께 쓴다.
// 승찬 결정(12/29): 하루 10:00~22:00에서 일정(장소가 있으면 이동 앞뒤 20분), 점심 12:30~13:30, 저녁 18:00~18:30을 뺀다.
// 단위는 1시간이라 1시간이 안 되는 틈은 버린다. 이어진 시간은 자동으로 나누지 않고, 승찬이 고른 곳(cuts)에서만 나눈다.
// '과제·복습'과 '학원 숙제' 일정은 숙제하는 시간이라 빈 시간으로 센다. 오늘이면 지금(10분 단위 올림)부터.
export const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const OPT = { from: 600, to: 1320, meals: [[750, 810], [1080, 1110]], pad: 20, min: 60 };
export const isStudy = (title) => /^\s*(과제\s*[·.]\s*복습|학원 숙제)/.test(title || '');

// 일정 [{start,end,location,title}] → 바쁜 구간 [[s,e]]
export function busyOf(events, o = OPT) {
  const out = [];
  for (const e of events) {
    if (isStudy(e.title)) continue;
    const s = toMin(e.start); if (s == null) continue;          // 종일 일정은 시간을 막지 않는다
    let en = toMin(e.end); if (en == null || en <= s) en = s + 60;
    const p = e.location ? o.pad : 0;
    out.push([s - p, en + p]);
  }
  return out;
}

export function freeSlots(events, { now = null, cuts = [], ...rest } = {}) {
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
    for (const c of cuts.map(toMin).filter((c) => c != null).sort((x, y) => x - y)) {
      if (c - a >= o.min && b - c >= o.min) { out.push([a, c]); a = c; }
    }
    out.push([a, b]);
  }
  return out;
}

// 이 칸에서 나눌 수 있는 자리: 시작에서 1시간마다, 뒤에 1시간 이상 남는 곳
export function cutPoints([a, b], min = OPT.min) { const l = []; for (let t = a + min; b - t >= min; t += min) l.push(hm(t)); return l; }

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

// 배치안(2026-12-30 사용자 의견 '타임박싱하기가 너무 번거로워'): 아직 안 놓은 블록을 마감 순서로, 들어가는 가장 이른 칸에 이어 붙인다.
// 칸을 나누지는 않는다(12/29 결정 그대로). skip 은 승찬이 직접 빼 둔 것. 안 들어가는 블록은 웨이브에 남는다
export function autoPlace(books, place, slots, skip = new Set()) {
  const out = { ...place }, used = new Map(slots.map(([a]) => [hm(a), 0]));
  for (const b of books) if (used.has(out[b.id])) used.set(out[b.id], used.get(out[b.id]) + b.est);
  for (const b of books) {
    if (out[b.id] || b.fin || skip.has(b.id)) continue;
    const s = slots.find(([a, e]) => used.get(hm(a)) + b.est <= e - a);
    if (s) { out[b.id] = hm(s[0]); used.set(hm(s[0]), used.get(hm(s[0])) + b.est); }
  }
  return out;
}
