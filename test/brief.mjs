// WS '오늘' 슬라이드 검사: 한국 날짜, 일정 정렬, 마크다운(안전), 겹침·지금 상태. 실행: node test/brief.mjs
import assert from 'node:assert/strict';
import { kstDate, addDays, sortEvents } from '../src/brief.js';
import { md, overlaps, states, toMin, kstHM } from '../public/decide/brief.js';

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

// 겹침·지금 상태
const day = [
  { id: '1', start: '09:00', end: '10:00' },
  { id: '2', start: '09:30', end: '11:00' },
  { id: '3', start: '13:00', end: null },   // 끝이 없으면 1시간
  { id: '4', start: '13:30', end: '14:00' },
  { id: '5', start: null, end: null },      // 종일
  { id: '6', start: '18:00', end: '19:00' },
];
assert.deepEqual([...overlaps(day)].sort(), ['1', '2', '3', '4']);
const st = states(day, toMin('10:30'));
assert.equal(st['1'], 'past');
assert.equal(st['2'], 'now');
assert.equal(st['3'], 'next');
assert.equal(st['6'], 'later');
assert.equal(st['5'], 'allday');

console.log('brief ok');
