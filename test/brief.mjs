// WS '오늘' 슬라이드 검사: 한국 날짜, 일정 정렬, 마크다운(안전), 지금 상태. 실행: node test/brief.mjs
import assert from 'node:assert/strict';
import { kstDate, addDays, sortEvents, mergeDeadlines } from '../src/brief.js';
import { md, states, toMin, kstHM, renderBrief, daysUntil, ddayLabel, ddayTone, focus, evening, memos } from '../public/decide/brief.js';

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

// 맨 위 '지금': 진행 중(겹치면 늦게 시작한 것) → 다음까지 빈 시간 → 끝 → 없음
const day = [
  { id: 'a', start: '08:00', end: '16:00', title: '학교', kind: 'school' },
  { id: 'b', start: '09:00', end: '11:00', title: '보고서', kind: 'plan' },
  { id: 'c', start: '18:00', end: '22:00', title: '백인대장', kind: 'academy' },
];
assert.equal(focus(day, toMin('08:30')).name, '학교');
assert.deepEqual([focus(day, toMin('10:00')).name, focus(day, toMin('10:00')).p, focus(day, toMin('10:00')).sub], ['보고서', 50, ['11:00까지', '1시간 남음']]);
assert.deepEqual([focus(day, toMin('16:50')).name, focus(day, toMin('16:50')).sub], ['1시간 10분 비어 있어요', ['18:00 백인대장']]);
assert.equal(focus(day, toMin('22:30')).name, '일정이 다 끝났어요');
assert.equal(focus([], 600).name, '일정이 없어요');
// 브리핑 줄 → 그 시각 일정의 메모
assert.deepEqual(memos('- **날씨:** 비\n- **9:00 보고서** 표 두 개\n- **18:00 백인대장**: [프린트](https://a.b) **챙기기**'), { '09:00': '표 두 개', '18:00': '프린트 챙기기' });

// 화면: 지금 → 다음 → 마감(7일 안, 임박은 빨강), 나머지는 접힘. 글자는 이스케이프
const box = { innerHTML: '' };
renderBrief(box, {
  date: '2026-12-21',
  brief: { body_md: '오늘은 **비** 소식이 있어요.', updated_at: '2026-12-21T06:40:00+09:00' },
  events: [{ id: 'e1', date: '2026-12-21', start: '18:00', end: '22:00', title: '백인대장 <본수업>', kind: 'academy' }],
  deadlines: [{ title: '보고서', date: '2026-12-21', time: '23:55' }, { title: '거점학교', date: '2027-01-13', note: '권장' }],
}, Date.parse('2026-12-21T03:00:00Z'));
const bh = box.innerHTML;
assert.match(bh, /td-now[\s\S]*6시간 비어 있어요[\s\S]*<h3>다음<\/h3>[\s\S]*<h3>마감<\/h3>/);
assert.match(bh, /class="bf-dl t-hot"><span class="bf-dd num">D-DAY<\/span>/);
assert.match(bh, /class="bf-dl t-far"><span class="bf-dd num">D-23<\/span>/);
assert.match(bh, /그 뒤 마감 1개<\/summary>[\s\S]*거점학교/);
assert.match(bh, /백인대장 &lt;본수업&gt;/);
renderBrief(box, { date: '2026-12-21', brief: null, events: [], deadlines: [] }, Date.parse('2026-12-21T03:00:00Z'));
assert.doesNotMatch(box.innerHTML, /브리핑 글|아직 오늘/);
{
  const day = [{ id: 'a', kind: 'academy', title: '수학 학원', start: '16:30', end: '18:30' }, { id: 'b', kind: 'study', title: '자습', start: '20:00', end: '22:00' }];
  assert.equal(evening(day, 17 * 60), false); assert.equal(evening(day, 18 * 60 + 30), true); assert.equal(evening([{ ...day[0], end: '22:00' }], 20 * 60), false); assert.equal(evening([{ ...day[0], end: '22:00' }], 21 * 60), true);
  const at = (n) => { renderBrief(box, { date: '2026-12-17', events: day, deadlines: [] }, Date.parse('2026-12-17T20:30:00+09:00'), n); return box.innerHTML; };
  assert.match(at(0), /오늘 숙제 넣기[\s\S]*수학 학원[\s\S]*data-act="hw"[\s\S]*남은 일정[\s\S]*자습/); assert.match(at(3), /숙제 3개 넣었어요[\s\S]*data-act="box"/);
}
assert.match(box.innerHTML, /7일 안에 마감이 없어요/);

console.log('brief ok');
