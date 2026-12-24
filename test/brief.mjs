// WS '오늘' 슬라이드 검사: 한국 날짜, 일정 정렬, 마크다운(안전), 지금 상태. 실행: node test/brief.mjs
import assert from 'node:assert/strict';
import { kstDate, addDays, sortEvents, mergeDeadlines } from '../src/brief.js';
import { md, states, toMin, kstHM, renderBrief, daysUntil, ddayLabel, ddayTone } from '../public/decide/brief.js';
import { pickScene, art, SCENES, sceneFor, caption, weatherOf } from '../public/decide/art.js';

// 한국 날짜: UTC 15:00 = 다음 날 00:00 KST
assert.equal(kstDate(Date.parse('2026-12-17T14:59:00Z')), '2026-12-17');
assert.equal(kstDate(Date.parse('2026-12-17T15:00:00Z')), '2026-12-18');
assert.equal(kstHM(Date.parse('2026-12-17T15:05:00Z')), '00:05');
assert.equal(addDays('2026-12-28', 6), '2027-01-03');
assert.equal(addDays('2028-02-28', 1), '2028-02-29');

// 정렬: 날짜 → 종일 먼저 → 시작 시각
const ev = sortEvents([
  { id: 'c', date: '2026-12-17', start: '13:00', title: '학원' },
  { id: 'a', date: '2026-12-17', start: null, title: '방학식' },
  { id: 'b', date: '2026-12-17', start: '08:30', title: '등교' },
  { id: 'z', date: '2026-12-16', start: '23:00', title: '어제' },
]);
assert.deepEqual(ev.map((e) => e.id), ['z', 'a', 'b', 'c']);

// 마크다운: 태그는 글자로, 링크는 http(s)만
const h = md('# 오늘\n\n**중요** 한 줄\n둘째 줄 `x<y`\n\n- [ ] 숙제\n- [x] 단어\n- 그냥\n\n1. 하나\n2. 둘\n\n> 인용\n\n---\n<script>alert(1)</script> [링크](https://a.b/c?d=1&e=2) [나쁜](javascript:alert(1)) <img src=x onerror=1>');
assert.match(h, /<h2>오늘<\/h2>/);
assert.match(h, /<strong>중요<\/strong> 한 줄<br>둘째 줄 <code>x&lt;y<\/code>/);
assert.match(h, /<li class="task">숙제<\/li><li class="task done">단어<\/li><li>그냥<\/li>/);
assert.match(h, /<ol><li>하나<\/li><li>둘<\/li><\/ol>/);
assert.match(h, /<blockquote>인용<\/blockquote>/);
assert.match(h, /<hr>/);
assert.ok(!/<script|<img/.test(h), '태그는 이스케이프');
assert.match(h, /&lt;script&gt;/);
assert.match(h, /<a href="https:\/\/a\.b\/c\?d=1&amp;e=2" target="_blank" rel="noopener noreferrer">링크<\/a>/);
assert.ok(!/href="javascript/.test(h), 'javascript: 링크 없음');
assert.equal(md(''), '');
assert.match(md('a *기울임* b'), /<em>기울임<\/em>/);
assert.match(md('"따옴표" \'홑\''), /&quot;따옴표&quot; &#39;홑&#39;/);

// 지금 상태
const day0 = [
  { id: '1', start: '09:00', end: '10:00' },
  { id: '2', start: '09:30', end: '11:00' },
  { id: '3', start: '13:00', end: null },   // 끝이 없으면 1시간
  { id: '4', start: '13:30', end: '14:00' },
  { id: '5', start: null, end: null },      // 종일
  { id: '6', start: '18:00', end: '19:00' },
];
const st = states(day0, toMin('10:30'));
assert.equal(st['1'], 'past');
assert.equal(st['2'], 'now');
assert.equal(st['3'], 'next');
assert.equal(st['6'], 'later');
assert.equal(st['5'], 'allday');

// 마감: 두 표를 합치고 같은 날 같은 제목은 하나, 날짜 → 시각 순, 개수 제한
const dls = mergeDeadlines(
  [{ title: '거점학교 과목 신청', date: '2027-01-13', note: '학교 권장 마감', source: 'kakao' }, { title: '보고서', date: '2026-12-21', source: 'kakao' }],
  [{ title: '보고서', date: '2026-12-21', time: '23:55' }, { title: '단어 시험', date: '2026-12-22', time: '09:00' }, { title: 'x', date: 'bad' }],
);
assert.deepEqual(dls.map((d) => d.title), ['보고서', '단어 시험', '거점학교 과목 신청']);
assert.equal(dls[0].from, 'kakao');
assert.equal(mergeDeadlines([], Array.from({ length: 12 }, (_, i) => ({ title: 't' + i, date: '2027-01-' + String(i + 10) })), 8).length, 8);
assert.equal(daysUntil('2026-12-21', '2027-01-13'), 23);
assert.equal(daysUntil('2026-12-31', '2027-01-01'), 1);
assert.equal(ddayLabel(0), 'D-DAY'); assert.equal(ddayLabel(3), 'D-3'); assert.equal(ddayLabel(-1), '지남');
assert.equal(ddayTone(0), 'hot'); assert.equal(ddayTone(1), 'hot'); assert.equal(ddayTone(5), 'near'); assert.equal(ddayTone(23), 'far');

// 그림: 비·눈이 먼저, 해가 없으면 새벽, 흐림, 그 밖 맑음
assert.equal(pickScene('오후에 비가 와요. 우산 챙기기', 12), 'rain');
assert.equal(pickScene('밤사이 눈이 와서 미끄러워요', 5), 'snow');
assert.equal(pickScene('하루 종일 흐림', 10), 'cloud');
assert.equal(pickScene('흐림', 5), 'night');
assert.equal(pickScene('눈 감고 쉬기', 10), 'clear'); // 눈(eye)은 눈(snow)이 아님
assert.equal(pickScene('', 21), 'night');
assert.equal(pickScene(null, 9), 'clear');
for (const k of SCENES) for (const w of ['clear', 'cloud', 'rain', 'snow']) assert.match(art(k, w, 600), /^<svg class="art" role="img" aria-label="[^"]+" viewBox="0 0 360 160"/);
assert.equal(SCENES.length, 6);
assert.match(art('nope'), /레코드판/); // 모르는 장면은 빈 시간

// 일정 장면: 진행 중 일정 종류 → 없으면 시각
const day = [
  { id: 'a', start: '08:00', end: '16:00', title: '학교', kind: 'school' },
  { id: 'b', start: '09:00', end: '11:00', title: '[우선] 보고서', kind: 'plan' },
  { id: 'c', start: '18:00', end: '22:00', title: '백인대장', kind: 'academy' },
];
assert.equal(sceneFor(day, toMin('07:00')).scene, 'morning');
assert.equal(sceneFor(day, toMin('08:30')).scene, 'school');
assert.equal(sceneFor(day, toMin('10:00')).scene, 'study'); // 겹치면 늦게 시작한 것
assert.equal(sceneFor(day, toMin('17:00')).scene, 'free');
assert.equal(sceneFor(day, toMin('19:00')).scene, 'academy');
assert.equal(sceneFor(day, toMin('22:30')).scene, 'night');
assert.equal(sceneFor([], toMin('03:00')).scene, 'night');
assert.equal(sceneFor([], toMin('14:00')).scene, 'free');
assert.match(caption(sceneFor(day, toMin('10:00'))), /<b>보고서<\/b><span>11:00까지 · 1시간 남음/);
assert.match(caption(sceneFor(day, toMin('16:50'))), /<b>빈 시간<\/b><span>다음 백인대장 18:00 · 1시간 10분 뒤/);
assert.match(caption(sceneFor(day, toMin('22:30'))), /오늘 남은 일정 없음/);
assert.equal(weatherOf('- **날씨:** 흐리고 오후에 비가 와요'), 'rain');

// 화면: 그림 · 날짜 · 브리핑 · 마감(임박은 빨강) · 일정, 글자는 이스케이프
const box = { innerHTML: '' };
renderBrief(box, {
  date: '2026-12-21',
  brief: { body_md: '오늘은 **비** 소식이 있어요.', updated_at: '2026-12-21T06:40:00+09:00' },
  events: [{ id: 'e1', date: '2026-12-21', start: '18:00', end: '22:00', title: '백인대장 <본수업>', kind: 'academy' }],
  deadlines: [{ title: '보고서', date: '2026-12-21', time: '23:55' }, { title: '거점학교', date: '2027-01-13', note: '권장' }],
}, Date.parse('2026-12-21T03:00:00Z'));
const bh = box.innerHTML;
assert.match(bh, /data-scene="free" data-wx="rain"/); // 12:00, 18시 학원 전
assert.match(bh, /<b>브리핑<\/b>[\s\S]*<b>마감<\/b>[\s\S]*<b>남은 일정<\/b>[\s\S]*<b>Morning Brief<\/b>/);
assert.match(bh, /class="bf-dl t-hot"><span class="bf-dd num">D-DAY<\/span>/);
assert.match(bh, /class="bf-dl t-far"><span class="bf-dd num">D-23<\/span>/);
assert.match(bh, /<em class="num hot">임박 1<\/em>/);
assert.match(bh, /백인대장 &lt;본수업&gt;/);
renderBrief(box, { date: '2026-12-21', brief: null, events: [], deadlines: [] }, Date.parse('2026-12-21T03:00:00Z'));
assert.match(box.innerHTML, /아직 오늘 브리프가 없어요/);
assert.match(box.innerHTML, /60일 안에 마감 없음/);

console.log('brief ok');

// 2026-12-25 브리프 한 장: 브리핑은 첫 문단만, 뉴스는 제목 3개
{
  const { leadOf } = await import('../public/decide/brief.js');
  assert.equal(leadOf('첫 줄이에요. 둘째 문장. 셋째 문장.\n\n- **08:00 학교:** 길게'), '첫 줄이에요. 둘째 문장.');
  const nb = { innerHTML: '' };
  renderBrief(nb, { date: '2026-12-21', brief: null, events: [], deadlines: [] }, Date.parse('2026-12-21T03:00:00Z'),
    { news: { cards: [1, 2, 3, 4].map((i) => ({ title: '뉴스' + i, kind: 'Science · AI', source: { url: 'https://example.com/' + i } })) } });
  assert.equal((nb.innerHTML.match(/class="bf-nw"/g) || []).length, 3);
  assert.match(nb.innerHTML, /4개 중 3/);
}
{
  const { stepAt, dayKind, renderRoutine } = await import('../public/decide/routine.js');
  assert.equal(stepAt(toMin('07:59')), -1);
  assert.equal(stepAt(toMin('08:40')), 3);
  assert.equal(stepAt(toMin('09:45')), 6);
  assert.equal(stepAt(toMin('10:30')), 7);
  assert.equal(dayKind(Date.parse('2026-12-29T00:00:00Z')), 'on');
  assert.equal(dayKind(Date.parse('2027-01-02T00:00:00Z')), 'weekend');
  assert.equal(dayKind(Date.parse('2026-12-24T00:00:00Z')), 'before');
  const rb = { innerHTML: '' };
  renderRoutine(rb, Date.parse('2026-12-28T23:40:00Z')); // 12/29 08:40 KST
  assert.match(rb.innerHTML, /rt-row on"><span class="rt-t num">8:35/);
}
console.log('routine ok');
