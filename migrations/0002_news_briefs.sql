-- 2026-12-17 WS 'Morning Brief' 슬라이드용 표. 외부(Claude)가 매일 아침 채우고, Worker는 읽기만 한다(GET /api/news).
-- Worker도 첫 요청 때 같은 문장을 돌린다(src/util.js ensureTables). 몇 번 돌려도 안전하다.
CREATE TABLE IF NOT EXISTS news_briefs (
  date TEXT PRIMARY KEY,      -- 'YYYY-MM-DD' (KST)
  cards_json TEXT NOT NULL,   -- 카드 배열 JSON: [{title, summary, why, source:{name,url}, image:{url,alt,credit}}] (5장)
  updated_at TEXT NOT NULL
);
