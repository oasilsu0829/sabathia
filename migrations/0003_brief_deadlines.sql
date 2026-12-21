-- WS 브리프 마감(2026-12-20 원격 D1에 직접 만듦). 외부(Claude)가 카톡 등에서 모은 마감을 넣고, Worker는 /api/today 에서 읽기만 한다
CREATE TABLE IF NOT EXISTS brief_deadlines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  note TEXT,
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(title, date)
);
