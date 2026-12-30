CREATE TABLE IF NOT EXISTS subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh   TEXT NOT NULL,
  auth     TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reminders (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  at    TEXT NOT NULL,           -- UTC ISO 8601
  sent  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_due ON reminders (sent, at);
-- 일정 (OpenClaw 스킬 · /schedule/ 앱). Worker가 첫 요청 때 자동으로 만든다
CREATE TABLE IF NOT EXISTS events (
  id       TEXT PRIMARY KEY,
  title    TEXT NOT NULL,
  date     TEXT NOT NULL,          -- YYYY-MM-DD (한국 날짜)
  time     TEXT,                   -- HH:MM
  end_time TEXT,
  kind     TEXT NOT NULL DEFAULT 'event',  -- event | task | deadline
  done     INTEGER NOT NULL DEFAULT 0,
  note     TEXT NOT NULL DEFAULT '',
  source   TEXT NOT NULL DEFAULT '',
  updated  TEXT NOT NULL,
  cat      TEXT NOT NULL DEFAULT ''   -- '' | report | school | academy | none (묶음)
);
CREATE INDEX IF NOT EXISTS idx_events_date ON events (date);

-- 아래 테이블도 Worker가 첫 요청(또는 첫 cron) 때 자동으로 만든다 (src/util.js)
-- 알림 설정 (k = 'notify', v = {"lead":10,"am":"07:30","pm":"20:00"})
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
-- 반복 알림: days = 요일 숫자를 이어 붙인 글자('135' = 월·수·금, 0 = 일요일), time = 한국 시각 HH:MM
CREATE TABLE IF NOT EXISTS repeats (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  title  TEXT NOT NULL,
  time   TEXT NOT NULL,
  days   TEXT NOT NULL DEFAULT '0123456',
  active INTEGER NOT NULL DEFAULT 1
);
-- 보낸 알림 기록 (같은 알림을 두 번 보내지 않게)
CREATE TABLE IF NOT EXISTS push_log (k TEXT PRIMARY KEY, at INTEGER NOT NULL);
-- 장부: 프로젝트 하나가 한 줄. data = JSON, updated = ms, deleted = 지운 표시
CREATE TABLE IF NOT EXISTS projects (
  id      TEXT PRIMARY KEY,
  data    TEXT NOT NULL,
  updated INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

-- 음악 잼: 손님이 넣은 곡 대기열(호스트 화면이 가져가 Spotify 플레이리스트에 넣고 지운다)
CREATE TABLE IF NOT EXISTS jam_q (
  id    TEXT PRIMARY KEY,
  pid   TEXT NOT NULL,
  uris  TEXT NOT NULL DEFAULT '[]',
  q     TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  by    TEXT NOT NULL DEFAULT '',
  at    INTEGER NOT NULL,
  kind  TEXT NOT NULL DEFAULT ''  -- '' 곡 넣기, 'ctl' 참가자 조작(q = 'next:-1' 등)
);

-- WS '오늘' 슬라이드(2026-12-17, migrations/0001_brief_calendar.sql). 외부(Claude)가 채우고 Worker는 읽기만
CREATE TABLE IF NOT EXISTS briefs (
  date       TEXT PRIMARY KEY,  -- 'YYYY-MM-DD' (KST)
  body_md    TEXT NOT NULL,     -- 마크다운 본문
  updated_at TEXT NOT NULL
);
-- 구글 캘린더 사본. 위 events(Sabathia 일정)와 다른 표
CREATE TABLE IF NOT EXISTS gcal_events (
  id         TEXT PRIMARY KEY,  -- 구글 캘린더 이벤트 id
  date       TEXT NOT NULL,     -- 'YYYY-MM-DD' (KST)
  start      TEXT,              -- 'HH:MM', 종일이면 NULL
  "end"      TEXT,
  title      TEXT NOT NULL,
  location   TEXT,
  kind       TEXT,              -- school / academy / plan 등
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gcal_events_date ON gcal_events (date);
-- 잠금 코드 틀린 횟수(주소별, 15분)
CREATE TABLE IF NOT EXISTS lock_try (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL);
-- WS 'Morning Brief' 슬라이드(2026-12-17, migrations/0002_news_briefs.sql). 외부(Claude)가 채우고 Worker는 읽기만
CREATE TABLE IF NOT EXISTS news_briefs (
  date       TEXT PRIMARY KEY,  -- 'YYYY-MM-DD' (KST)
  cards_json TEXT NOT NULL,     -- 카드 배열 JSON: [{title, summary, why, source:{name,url}, image:{url,alt,credit}}]
  updated_at TEXT NOT NULL
);
-- 숙제 task(2026-12-29). src/tasks.js 도 없으면 만든다. status: ask(물어볼 것) open done none(숙제 없음) filled(답해서 채움)
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'homework', academy TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', book TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', from_n INTEGER, to_n INTEGER, done_n INTEGER NOT NULL DEFAULT 0, assigned TEXT NOT NULL, due TEXT NOT NULL, min_per REAL NOT NULL DEFAULT 3, status TEXT NOT NULL DEFAULT 'open', note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', src_id TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
-- 학원: 캘린더 제목과 카톡 보낸 사람으로 짝짓는다(아침 예약 작업이 읽는다)
CREATE TABLE IF NOT EXISTS academies (name TEXT PRIMARY KEY, match_title TEXT NOT NULL, senders TEXT NOT NULL, subject TEXT NOT NULL, starts TEXT NOT NULL DEFAULT '');
