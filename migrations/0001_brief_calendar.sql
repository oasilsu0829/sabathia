-- 2026-12-17 WS '오늘' 슬라이드용 표 두 개. 외부(Claude)가 매일 아침 채우고, Worker는 읽기만 한다.
-- 일정 표 이름은 gcal_events: 같은 DB에 Sabathia 일정 표 'events'(열이 다름)가 이미 있어서 이름을 바꿨다.
-- Worker도 첫 요청 때 같은 문장을 돌린다(src/util.js ensureTables). 몇 번 돌려도 안전하다.
CREATE TABLE IF NOT EXISTS briefs (
  date TEXT PRIMARY KEY,      -- 'YYYY-MM-DD' (KST)
  body_md TEXT NOT NULL,      -- 마크다운 본문
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gcal_events (
  id TEXT PRIMARY KEY,        -- 구글 캘린더 이벤트 id
  date TEXT NOT NULL,         -- 'YYYY-MM-DD' (KST)
  start TEXT, "end" TEXT,     -- 'HH:MM', 종일이면 NULL
  title TEXT NOT NULL,
  location TEXT,
  kind TEXT,                  -- school / academy / plan 등
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gcal_events_date ON gcal_events (date);
-- 잠금 코드 틀린 횟수(주소별, 15분)
CREATE TABLE IF NOT EXISTS lock_try (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL);
