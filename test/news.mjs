// WS 'Morning Brief' 검사: 카드 모양 맞추기(서버), 안전한 그리기(화면). 실행: node test/news.mjs
import assert from 'node:assert/strict';
import { normCard, parseCards } from '../src/news.js';
import { renderNews } from '../public/decide/news.js';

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

// 화면: 모든 글자 이스케이프, 링크는 새 창 + noopener
const el = { innerHTML: '', querySelectorAll: () => [] };
renderNews(el, { date: '2026-12-17', news: { updated_at: '2026-12-16T22:05:00Z', cards: [
  { title: '<script>x</script>', summary: 's"1', why: 'w', source: { name: 'Nature', url: 'https://nature.com/a?b=1&c=2' }, image: { url: 'https://i.example/a.jpg', alt: 'a', credit: '' } },
  { title: '둘', summary: '', why: '', source: { name: '', url: 'javascript:alert(1)' }, image: { url: '' } },
] } });
const h = el.innerHTML;
assert.ok(!/<script/.test(h)); assert.match(h, /&lt;script&gt;/);
assert.match(h, /<h2 class="bf-h">12월 17일 <span>목요일<\/span><\/h2>/);
assert.match(h, /SCIENCE · 2/);
assert.match(h, /<a href="https:\/\/nature\.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">Nature/);
assert.ok(!/javascript:/.test(h));
assert.match(h, /class="nw-card lead"/);
assert.match(h, /왜 흥미로운가/);
assert.match(h, /nw-img none/);          // 둘째 카드: 이미지 없음 → 번호만
assert.match(h, /07:05 업데이트/);        // 22:05Z = 07:05 KST

// 빈 상태·잠김
renderNews(el, { date: '2026-12-17', news: null });
assert.match(el.innerHTML, /아직 오늘 브리핑이 없어요/);
renderNews(el, { date: '2026-12-17', news: { cards: [], bad: true } });
assert.match(el.innerHTML, /형식이 맞지 않아/);
renderNews(el, { locked: true });
assert.match(el.innerHTML, /\/lock\?next=%2Fdecide%2Fws%3Fv%3Dnews/);

console.log('news ok');
