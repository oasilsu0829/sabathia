// WS 'Morning Brief' 검사: 카드 모양 맞추기(서버), 안전한 그리기(화면). 실행: node test/news.mjs
import assert from 'node:assert/strict';
import { normCard, parseCards } from '../src/news.js';
import { ARTS, artFor } from '../public/decide/mbart.js';
import { renderNews, cardCode } from '../public/decide/news.js';

// 서버: 이름이 달라도 받고, 링크·이미지는 http(s)만
const a = normCard({ headline: '제목', summary: '요약', why_interesting: '이유', source_name: 'Nature', source_url: 'https://nature.com/x', image_url: 'javascript:alert(1)' });
assert.equal(a.title, '제목'); assert.equal(a.why, '이유');
assert.deepEqual(a.source, { name: 'Nature', url: 'https://nature.com/x' });
assert.equal(a.image.url, '');
const b = normCard({ title: 'B', source: { name: 'S', url: 'ftp://x' }, image: { url: 'https://i.example/a.jpg', alt: '알트', credit: 'NASA' } });
assert.equal(b.source.url, ''); assert.equal(b.image.url, 'https://i.example/a.jpg'); assert.equal(b.image.credit, 'NASA');
assert.equal(normCard({ summary: '제목 없음' }), null);
assert.equal(parseCards('[{"title":"x"},{"no":1}]').cards.length, 1);
assert.equal(parseCards('{"cards":[{"title":"x"}]}').cards.length, 1);
assert.deepEqual(parseCards('{bad'), { cards: [], bad: true });
assert.deepEqual(parseCards('{"x":1}'), { cards: [], bad: true });

// 서버: 종류·문단·색·질문·호 번호
const k = normCard({ title: 'K', category: 'Science · Genetics', summary: '첫 문단\n\n둘째 문단', colors: ['#112233', 'red', '#abc', '#123456'], accent: '#8ad8ff', image: { url: 'https://i.example/a.jpg', link: 'https://unsplash.com/x', credit: 'Photo' } });
assert.equal(k.kind, 'Science · Genetics');
assert.deepEqual(k.body, ['첫 문단', '둘째 문단']);
assert.deepEqual(k.colors, ['#112233', '#abc', '#123456']); assert.equal(k.accent, '#8ad8ff');
assert.equal(k.image.link, 'https://unsplash.com/x');
assert.deepEqual(normCard({ title: 'P', paragraphs: ['a', ' ', 'b'], colors: ['#000', 'x'] }).body, ['a', 'b']);
assert.equal(normCard({ title: 'P', colors: ['#000', 'x'] }).colors, undefined);
const pq = parseCards('{"cards":[{"title":"x"}],"question":"질문?","issue":7}');
assert.equal(pq.question, '질문?'); assert.equal(pq.issue, 7);

// 화면: 모든 글자 이스케이프, 링크는 새 창 + noopener, 아티팩트 모양(Morning · 진행 막대 · Back/Next · 오늘의 질문)
const el = { innerHTML: '', querySelectorAll: () => [] };
renderNews(el, { date: '2026-12-18', news: { issue: 7, updated_at: '2026-12-18T08:15:00+09:00', question: '<b>질문</b>', cards: [
  { title: '<script>x</script>', kind: 'Science · Genetics', body: ['p"1', 'p2'], why: 'w', source: { name: 'Nature', url: 'https://nature.com/a?b=1&c=2' }, image: { url: 'https://i.example/a.jpg', alt: 'a', credit: 'Photo · X', link: 'javascript:alert(1)' }, colors: ['#111', '#222', '#333'], accent: '#abcdef' },
  { title: '둘', summary: '요약만', why: '', source: { name: '', url: 'javascript:alert(1)' }, image: { url: '' }, colors: ['url(x)', '#000', '#000'] },
] } });
const h = el.innerHTML;
assert.ok(!/<script/.test(h)); assert.match(h, /&lt;script&gt;/);
assert.match(h, /<b>Morning<\/b><span class="num">Issue 07 · Fri, Dec 18<\/span>/);
assert.equal((h.match(/<i><\/i>/g) || []).length, 2 + 3); // 번짐 두 겹 + 진행 막대(카드 2 + 질문 1)
assert.match(h, /<a class="mb-src" href="https:\/\/nature\.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">Source · Nature ↗/);
assert.ok(!/javascript:/.test(h));
assert.match(h, /Why it matters/);
assert.match(h, /<p>p&quot;1<\/p><p>p2<\/p>/);
assert.match(h, /<p>요약만<\/p>/);
assert.match(h, /data-c="#111,#222,#333" data-a="#abcdef"/);
assert.match(h, /data-c="#2a6a3a,#c8a23a,#08140a" data-a="#c8f08a"/); // 색이 틀리면 둘째 기본 색
assert.match(h, /<span>Photo · X<\/span>/);                           // 링크가 아니면 글자만
assert.match(h, /Question of the day<\/b><h1 class="mb-t">&lt;b&gt;질문/);
assert.ok(!/mb-nav|mb-next|mb-prev/.test(h)); // Back/Next 버튼 없음(2026-12-21)
assert.equal((h.match(/class="mb-ph"/g) || []).length, 1);           // 사진 있는 카드 하나
assert.ok((h.match(/class="mb-ph art"><svg class="mb-art"/g) || []).length >= 1);   // 사진 없는 카드는 그래픽
assert.equal(ARTS.length, 10);
ARTS.forEach((a) => { const s = a(); assert.ok(s.length < 60000 && !/NaN|undefined|Gradient|filter/.test(s)); });
assert.equal(new Set(Array.from({ length: 10 }, (_, i) => artFor(i))).size, 10);    // 열 장까지 안 겹침
assert.equal(artFor(3), artFor(3));                                                  // 다시 그려도 그대로

// 길게 누르기 코드: 기사 카드에만, 질문 카드에는 없음
assert.equal(cardCode('2026-12-18', 2), 'MB-20261218-3');
assert.match(h, /data-code="MB-20261218-1"/); assert.match(h, /data-code="MB-20261218-2"/);
assert.equal((h.match(/data-code=/g) || []).length, 2);

// 질문 없으면 카드만
renderNews(el, { date: '2026-12-18', news: { cards: [{ title: 'a' }] } });
assert.ok(!/Question of the day/.test(el.innerHTML)); assert.ok(!/Issue/.test(el.innerHTML));

// 빈 상태·잠김
renderNews(el, { date: '2026-12-17', news: null });
assert.match(el.innerHTML, /아직 오늘 브리핑이 없어/);
renderNews(el, { date: '2026-12-17', news: { cards: [], bad: true } });
assert.match(el.innerHTML, /형식이 맞지 않아/);
renderNews(el, { locked: true });
assert.match(el.innerHTML, /\/lock\?next=%2Fdecide%2Fws%3Fv%3Dnews/);

console.log('news ok');
