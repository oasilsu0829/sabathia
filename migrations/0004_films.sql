-- 2026-12-27 WS 아침 영상(브리핑·브리프). 외부(Claude)가 매일 아침 채우고, Worker는 읽기만 한다(GET /api/film).
-- js 는 화면을 그리는 코드다. 일정이 들어 있으니 이 저장소(공개)에는 절대 넣지 않는다. Worker도 첫 요청 때 같은 문장을 돌린다(src/util.js).
CREATE TABLE IF NOT EXISTS films (
  date TEXT NOT NULL,         -- 'YYYY-MM-DD' (KST)
  kind TEXT NOT NULL,         -- 'briefing'(내 하루) | 'brief'(세상 소식)
  js TEXT NOT NULL,           -- window.BRIEFING / window.BRIEF 를 만드는 코드
  updated_at TEXT NOT NULL,
  PRIMARY KEY (date, kind)
);
