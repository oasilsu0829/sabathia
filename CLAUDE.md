# 자비스 (sabathia) — 작업 인계 메모

## 목표
개인용 "자비스" 파이프라인. 안드로이드 폰 중심. 텔레그램은 쓰지 않기로 함 (한국에서 이미지가 좋지 않음). **PWA + 웹 푸시** 방식.
학습앱은 전부 **Sabathia** 하나로 묶었다(2026-10-29). 한 주소, 한 번 설치(PWA 하나), 디자인 언어 v1.0(`docs/design-language.md`).
- 2026-11-07 사용자 결정: UI를 장부 시안 스타일(옅은 회색 바탕, 흰 둥근 카드, 옅은 그림자, Inter, 파랑 #004ac6)로 전면 교체. `public/theme.css`가 모든 페이지 <head> 끝에서 v1.0 변수를 덮어쓴다. 새 화면은 theme.css 기준. v1.0 문서의 색·글꼴·선·모서리 규칙은 theme.css가 우선
- 루트 `/` = Sabathia 홈. 예전 CMD 자비스 화면(리마인더 UI·배경화면)은 지웠다. 폰 앱 실행(런처)은 홈의 "폰 앱" 시트로
- 홈 배치(사용자가 시안에서 고름): 가로 화면 = C(하루 줄 3칸), 폰 = P5(시계 먼저 + 하루 띠), 패드 세로 = P6. 독(작업표시줄)은 어느 쪽에도 두지 않음
- 앱: 15577 `/plan/`, 어원 단어 `/vocab/`, 일정 `/schedule/`, 사진 PDF `/pdf/`, 수업 녹음 `/lecture/`, 장부 `/projects/`, 집중 `/focus/`, 시험대비 `/exam/`. 음악은 2026-11-13 별도 앱 T/L/L로 분리(`/music/`은 넘겨주는 페이지). 원본 저장소(Block-planner, llm-wiki-private)의 사본이고 이제 이쪽이 기준
- FFF 대시보드·주간 루틴은 쓰지 않음(사용자 결정). 할 일·일정은 Sabathia 일정(D1)으로
- 새 앱 추가: `public/<폴더>/index.html` + `public/apps.js`에 한 항목. 앱 페이지는 `/sabathia.js`를 불러오고 맨 위에 `SABATHIA` 줄을 둔다

## 결정된 것
- 호스팅: **Cloudflare 무료** (Workers + Static Assets + D1 + Cron). 카드가 필요 없음
  - Oracle Free Tier는 가입이 안 돼서 포기. 상시 켜둘 집 PC도 없음
- 사용자는 **지금 PC가 없음** → 배포는 **GitHub 연동(Workers Builds)** 방식. 로컬 `wrangler` 명령어를 전제로 하지 말 것
- 이 저장소에 있던 이전 텔레그램/OpenClaw 알리미 코드는 삭제함 (커밋 62ce707에 남아 있음)
- 기본 브랜치: `ccr-a6652a14-opge2l`
- Cloudflare Workers Builds 설정: Build command `npm run build`(echo만 함), Deploy command `npx wrangler deploy`. 이 칸에 브랜치 이름이 들어가면 `ccr-a6652a14-opge2l: not found`로 실패한다. 예전 빌드의 'Retry build'는 예전 설정으로 다시 도니, 설정을 고친 뒤에는 새 커밋으로 확인할 것

## 진행 중 (2026-10-29 세션에서 넘어옴)
- PR #1(학습앱 통합 + 새 홈), PR #2(홈 움직임) 병합됨
- 이름·아이콘: 웹 매니페스트는 PR #1부터 Sabathia. 폰에 예전에 설치한 '자비스' PWA는 크롬이 매니페스트 변경을 늦게(하루 단위, 확인 창) 반영하니 지우고 다시 설치하는 게 빠르다. 런처 APK(`android/`)도 이름 Sabathia + 컨택트 맵 적응형 아이콘으로 바꿈(applicationId는 그대로라 덮어 설치됨)
- **막힌 것: Cloudflare 미리보기 빌드 실패.** 로그는 매번 `Executing user build command: ccr-a6652a14-opge2l` → `not found`. 코드 문제 아님(`npx wrangler deploy --dry-run`, `versions upload --dry-run` 모두 통과). 대시보드 Settings → Builds의 Build command 칸이 화면엔 "None"(빈 칸)으로 보이는데 실제 저장값은 브랜치 이름인 것으로 보임. 오늘 02:54 UTC 정식 빌드는 `npm run build`로 성공했음
  - 다음 할 일: 사용자가 Build command에 `npm run build`를 직접 입력·저장(새로고침해서 남는지 확인) → Claude가 PR 브랜치에 실제 변경이 있는 새 커밋을 올려 확인(빈 커밋 금지) → 초록이면 사용자가 병합
  - 원인: Settings → Builds 위의 **Production / Previews Base** 탭 중 Previews Base(미리보기 빌드 설정)의 Build command에 브랜치 이름이 들어가 있었음. Production 탭은 정상(`npm run build` / `npx wrangler deploy`). Previews Base는 Build `npm run build`, Deploy `npx wrangler versions upload`. 2026-10-29 13:24 UTC 사용자가 Previews Base 수정 완료(캡처로 확인). 그래도 새 커밋 빌드가 예전 값(브랜치 이름)으로 실패해서, 'Builds for Preview branches'를 껐다 켜서 다시 저장함
  - 이 설정 그대로 병합하면 정식 배포도 같은 이유로 실패할 수 있음(사이트는 이전 버전 유지)
- 홈 시안 캔버스: https://claude.ai/artifact/Ggzhjjn3T6q6ZE5ZyXoro2 (가로 A–F, 세로 P1–P6). 사용자 선택: 가로 C(독 없음), 폰 P5, 패드 세로 P6 → 코드에 반영함(`public/index.html`, `public/today.js`)
- 병합 후 사용자가 할 일: 폰·패드 크롬에서 Sabathia 설치, 15577·어원 단어 온라인 저장에 예전 ID로 연결, 예전에 따로 설치한 '일정' 앱은 지워도 됨
- 앱 아이콘(2026-11-19): 아티팩트 'Sabathia 리퀴드 글라스'(https://claude.ai/artifact/PJGFjWxy853oCvUUXAfXN6) 셰이더를 사용자 캡처 값(조명 x .93 y .43 높이 .32, 세기 2, 굴절 .056, 두께 .082, 서리 .25)으로 렌더해 public/icon-192·512(둥근 남색 유리, 밖은 투명)·icon-maskable-512(남색 꽉 채움, 격자는 안전 영역 안)를 바꿈. 런처 APK 아이콘은 그대로
- 원본 저장소(Block-planner, llm-wiki-private, fff-dashboard)는 건드리지 않음. 예전 주소는 그대로 열림

## 2026-11-10 세션 (속도·오프라인 / 알림 / 장부 동기화)
- 브랜치 `claude/charming-mendel-vhuvjh`에 커밋 3개 + 문서. 로컬(wrangler dev + Playwright)에서 확인한 것: 오프라인으로 앱 8개 열림, 새로고침 때 최신 반영, 집중 30fps, 알림 설정 화면·API·cron 중복 방지, 토큰 401, 장부 두 기기 동기화·마감 → 일정·내보내기/가져오기
- 확인 못 한 것: 실제 기기에서 푸시가 오는지(샌드박스에서는 푸시 서버에 못 닿고 헤드리스 크롬은 알림 권한이 막혀 있음). 병합 뒤 폰에서 테스트 알림으로 확인할 것
- 병합 후 사용자가 할 일: 폰 크롬에 설치한 Sabathia → 일정 → 설정 → 알림 → "이 기기에서 알림 켜기" → 테스트 알림. 장부는 기기마다 한 번 열면 맞춰짐(토큰을 쓰면 일정 설정에 토큰이 들어 있어야 함)
- 알림 시각 기본값(10분 전 · 07:30 · 20:00)은 사용자에게 물었지만 답이 없어 임의로 정함. 설정에서 바꿀 수 있음

## 현재 상태
- [x] 코드 작성, 로컬 검증 완료 (API, cron, 푸시 암호화는 http_ece로 복호화 확인, VAPID JWT 서명 검증)
- [x] D1 `sabathia`(예전 이름 jarvis-db, id 985e94ca…) 생성, 테이블 생성 완료. ID는 `wrangler.toml`에 반영됨
- [x] **배포 완료: https://sabathia.oasilsu0829.workers.dev** (Project name `sabathia`, 브랜치는 위 기본 브랜치. Build command는 비우고 Deploy command는 `npx wrangler deploy`)
- [ ] 배포 주소의 `/keys.html`에서 키 생성 → Worker Settings에 Secret 등록: `VAPID_PUBLIC`, `VAPID_PRIVATE_JWK` (완료)
- [ ] 폰 크롬에서 Sabathia 설치 → 15577·어원 단어의 온라인 저장에서 예전 ID로 연결 (Firestore 키는 도메인 제한이 없어 새 주소에서도 동작 확인함)

## 구조
```
public/index.html   Sabathia 홈: 화면별 배치 3개(폰 <640 · 세로 화면 · 가로 화면), 오늘 하루 = 24시간 원 그래프 타임테이블(0시 위, 바깥부터 일정·15577·수업 고리, 00–06시는 수면으로 세 고리를 채움), 앱 아이콘(컨택트 맵, 홈에서만 앱 고유색), 폰 앱 시트(런처 브리지). 독 없음
public/apps.js      앱 목록(코드·이름·주소·고유색·홈 아이콘 진행률 계산). 새 앱은 여기에
public/today.js     홈의 "오늘 하루": 15577 보고(블록 위치·상태·수업·D-day) + /api/events + 어원 단어 보고를 한 줄로 모음
public/sabathia.js  공통: 런처 뒤로가기/홈 버튼, 앱 상태 보고(localStorage sabathia.status.<id>), /sw.js 등록
                    업데이트 확인(2026-11-23): /api/version(토큰 없음, wrangler.toml [version_metadata] CF_VERSION의 배포 id·시각)을 열 때·돌아올 때(5분 간격)·30분마다 확인. 이 기기가 받은 id(localStorage sabathia.ver)와 다르면 위쪽 띠 '새 버전 · 시각 [새로고침][나중에]'. 새로고침 = SW update + 지금 화면·공통 파일 cache:'reload'로 다시 받고 reload. 처음 보는 기기는 지금 id로 침. Sabathia.checkUpdate(true)는 수동 확인(결과를 띠로)
public/projects/merge.js  장부 합치기(화면·서버 공용)
public/sw.js        서비스 워커 하나가 / 전체를 맡음. 캐시를 먼저 보여 주고 뒤에서 갱신(다음에 열 때 반영), 새로고침·"최신 버전 확인"은 네트워크 먼저.
                    설치 때 앱 8개 화면을 미리 캐시. 글꼴·jsPDF는 버전과 무관한 캐시. push → 알림(누르면 url로 이동)
                    공통 파일이나 여러 화면을 함께 고치면 VERSION을 올릴 것
public/manifest.webmanifest  PWA 하나 (scope /)
public/plan/        15577 공부 블록 플래너 (Block-planner 사본). 온라인 저장은 Firestore planners/{ID}
public/vocab/       어원 단어 (Block-planner/vocab 사본을 v1.0으로 다시 그림). Firestore planners/v-{ID}
                    - 2회독(2026-11-22, v5): 시험 설정 exam.mid(1회독 끝나는 날). mid까지 범위 새 단어를 고르게, 그 뒤 시험 전날까지 범위를 한 번 더(c[4] <= mid인 카드를 번호순으로 하루 몫만큼 복습에 끼움, log p2). 2회독 중 범위 단어는 몰랐던 것만 내일 다시, 나머지는 due = 시험 다음 날로 미룸(capDue·finalize). v5 이주로 시험 설정을 2학기 기말(12/10, Day 46~60, mid 11/30)로 덮어씀
                    - Day 계획표(2026-11-23, 사용자 요청 '임의로 말고 Day 단위로'): exam.plan = {s(시작일), a, b, mid, day, p1[날짜별 끝 Day], p2[...]}. 날짜마다 끝 Day 하나, 시작은 앞 날짜 끝 다음(쉼 = 앞과 같거나 작은 값). 기본값은 splitEnds()가 단어 수로 고르게. 시험 날짜·범위·mid가 바뀌면 다시 만듦. 1회독 새 단어 = 오늘까지 배정된 Day의 안 본 단어(밀린 것 포함), 2회독 = 오늘까지 배정된 Day 중 c[4] <= mid. 오늘 화면 '영어 시험' 칸과 설정의 'Day 계획표' 버튼으로 편집
                    Day 46~60은 학교 시험지(표제어+동반의어+파생어) 목록. 셋째 칸이 어원 대신 묶음 이름. 기록 키가 단어 번호라 목록을 바꾸면 normalize()에 이주 함수를 단다(v2 migrate46, v4 migrate48). Day 54 25번은 사진에 가려 빠짐
public/pdf/         사진 PDF 묶음기 (llm-wiki-private/tools 사본, v1.0)
public/focus/       집중 타이머 Aero Focus (FOC-07). 파일 하나. theme.css를 쓰지 않는 몰입 화면(사용자 결정: CRT 열대 해변)
                    - 배경은 저해상도 캔버스에 그려 Skylance 2099와 같은 WebGL CRT 셰이더로 출력. 글자·버튼은 Inter + 글로우 + 약한 글리치(DOM)
                    - 실제 시각 → 해·달·하늘·바다 색. 날씨는 Open-Meteo(키 없음, 위치 권한 없으면 서울) 30분마다, 일출·일몰도 여기서
                    - 평소엔 현재 시각 표시, 시작하면 카운트다운. 숫자 누르면 시간 직접 입력(40 / 12:30 / 1.5)
                    - 소리: 파도(바다·바람·비·효과음)와 알람 음량 따로(localStorage aerofocus.vol). 알람은 압축기 거쳐 3번 반복 + 진동
                    - 사람(낚시·모래성·수영·산책)과 아프리카 펭귄 4마리는 1px 스프라이트(문자열로 정의). 키: T 시간대, W 날씨 미리보기, S 음소거
                    - 특별한 날(SDAYS 14개: 새해·설날·밸런타인·삼일절·어린이날·부처님오신날·현충일·광복절·추석·개천절·한글날·핼러윈·크리스마스·12/31). 음력 날짜는 LUNAR에 2026~2028만 적어 둠(이후 해는 추가 필요)
                    - 겨울(12~2월)엔 아델리펭귄 6~10마리가 바다에서 떼로 와서 배로 미끄러지며 돌아다니다 돌아감. 미리보기: 주소 끝 #day=xmas 같은 id, #day=winter, 키 H
                    - 원본은 claude.ai 아티팩트 https://claude.ai/artifact/QBbYAhP3pPsQuKkWmy7dsz (날씨 없는 이전 판). 이제 이쪽이 기준
public/exam/        시험대비 (EXM-08, 2026-11-10). 2026 1학년 2학기 기말(12/10 시작) 계획을 주차별 Todo로 수행 + 한눈에 보기
                    - 계획 자체(주차 WEEKS, 과목 SUBJ, 기본 할 일 seeds(), 원칙·목표)는 index.html 위쪽 상수에 적혀 있다. 다음 시험 때는 이 상수를 바꾼다
                    - 주차: 1주 11/10~13, 2주 11/14~22, 3주 11/23~29, 4주 11/30~12/6, 마무리 12/7~9 (마감선 11/29·12/6이 주 끝에 오게 Claude가 나눔). apps.js exam()에도 같은 날짜
                    - 탭: 계획(요약 3칸 · 날짜 띠 · 과목×주차 표 · 그 주 할 일 · 마감선 · 한 번만) / 오답(당일·3일·7일 재풀이, 실수 유형 집계) / 과목(목표·전략·시험 날짜·범위·서술형 배점)
                    - 저장 localStorage exam.v1 = { items, wrongs, subj } (항목마다 u, 지운 것은 del). 기본 할 일은 id 고정 + u: 0
                    - 동기화 /api/exam/sync (src/exam.js, D1 settings k='exam' 한 줄). 합치기 public/exam/merge.js를 화면·서버가 같이 씀(test/exam.mjs)
                    - 18:30~19:30에 열면 '고비 시간' 띠(light 표시된 할 일 + 오답 확인)
public/music/index.html  음악은 별도 앱 T/L/L(저장소 oasilsu0829/tll, https://tll.oasilsu0829.workers.dev)로 옮김(2026-11-13).
                    이 페이지는 처음 한 번 이 기기의 music.*·mag.* (토큰 제외)를 #from= 에 담아 넘기고, 그 뒤엔 그냥 넘긴다(tll.moved).
                    /deck/·/music/<파일>은 Worker가 새 주소로 301, /api/music/* 은 410. T/L/L은 Sabathia와 연결 없는 독자 앱(사용자 결정): 홈 아이콘 없음, D1도 따로(tll-db). jarvis-db의 music.*·jam_q는 T/L/L이 한 번 복사해 간 뒤 안 씀
public/decide/      Sabathia WS (2026-11-18 sabathiaWS 저장소 MVP를 옮김 → 2026-12-17부터 이쪽이 유일한 기준). 규칙 기반 판단, AI 호출 없음
                    - **오늘 화면 다시(2027-01-02 저녁 사용자 결정, 아래 줄보다 우선. 미리보기 단계, 배포 전).** 잡지 같은 "먹"은 쓰기 힘들다 → 읽기 쉬운 종이 다이어리 + 애플 캘린더 쪽. 가장 중요: 좌우로 나누지 말고 공책에 필기하듯 위에서 아래로 한 줄(넓은 화면도). 브리핑 글 칸은 뺌(먼저 보는 영상과 겹침), 메모는 일정 줄에. '영상 보기'는 날짜 옆
                      순서: 날짜 → 지금(저녁이면 숙제 넣기) → 다음 → 마감. 숙제는 저녁에 몰아서 넣으므로 18시 뒤로 학교·학원이 끝났거나 21시가 넘으면(brief.js evening, 시각은 Claude가 정함) 맨 위가 '오늘 숙제 넣기' → Task의 여러 줄 입력(task.js openMany: 오늘 수업한 학원을 한 줄씩 미리 써 둠, 한 줄에 숙제 하나) → 넣고 나면 'Daily-boxing' 버튼
                      색·선(밝은 종이 바탕 #e8e6e0, 왼쪽 칸 = 언제, 세로선 오른쪽 = 무엇)은 아직 이 저장소에 없다: 미리보기의 looks.css(html[data-look=paper]). 사용자가 좋다고 하면 ws.html 로 옮기고 나머지 화면·Daily-boxing·오프닝 끝 로고 색을 맞출 것
                    - **겉모습 다시(2027-01-02 사용자 의견: 색은 좋은데 일정 블록·칸 모양이 생각 없고 고급스럽지 않다, 오늘 화면에 정보가 너무 많다, 배치에 근거가 없다).** 아래 "먹" 모양 설명보다 이 줄이 우선. ws.html <style>을 통째로 다시 씀
                      수치는 ws.html :root 한곳(--pad 가장자리, --g 판 사이, --in 판 안쪽, --r 판 모서리 16, --b 블록 모서리 8, --t1~3 글자). 바탕 #101113, 판 #18191c, 세운 글자(Inter Tight), 선·기울인 글자·도형 기호·망점·점선 없음
                      일정 블록 모양은 하나: 과목 색 16% 섞은 면 + 안쪽 3px 세로선, 지금 것만 35%. 빨강은 오늘·내일 마감에만, 흰 채움은 지금 탭과 오늘 날짜에만
                      오늘 = 지금 하는 일(이름·남은 시간·진행 막대) → 다음 일정 3개 → 7일 안 마감 2개(1000px 이상과 패드는 오른쪽 위). 브리핑 줄 '**HH:MM 이름** 글'은 그 일정 밑 메모(brief.js memos). 지난 일정·먼 마감·브리핑 글은 접기. 큰 날짜·하루 띠·시간 합계·창가 그림(art.js)은 지움
                      디자인을 고치는 동안은 배포하지 않고 미리보기 아티팩트(https://claude.ai/artifact/DoYwzCwNo6SPCzWZaVKvzx)에 바로 올린다(사용자 결정)
                    - **겉모습 "먹"(2026-12-29 사용자 요청 '디자인 언어 변경').** ws.html <style> 전체를 바꿈. 검은 바탕, 흰 선 2px을 나눠 쓰는 판, 큰 기울인 글자(Barlow Condensed·Black Han Sans), 유리·그림자·흐림·빗금 없음.
                      같은 날 사용자 의견('데스크탑도 3개로 분리', '흰색이 많아 구분이 안 되고 피로')으로 고침: 넓은 화면도 한 장씩 넘김(1000px 이상 오늘은 세 칸, Morning Brief는 사진|글). 흰 채움은 지금 탭·주간의 오늘 칸에만, 지금 일정은 과목 색 채움, 구역은 짙은 회색 면 + 회색 선
                      이번 주의 큰 날짜(12.28 – 1.3)를 누르면 여덟 주를 골라 볼 수 있다(week.js, /api/week?date=). '이번 주로'로 돌아옴. 다른 주도 gcal_events 에 들어 있는 것만 보인다
                      아래 줄의 종이·유리·색유리·커브드 글라스·창가 그림 이야기는 그 전 기록이다(창가 그림은 CSS로 숨김, WS는 glass.js를 안 씀. box.html만 씀)
                      Morning Brief 사진(2026-12-29 사용자 요청): 사진이 없거나 못 불러오면 mbart.js 그래픽 10종 중 하나. 열 때마다 섞고 한 호 안에서는 겹치지 않음
                      사진 주소는 예약 작업 'WS 아침 데이터 채우기'가 넣는다. Unsplash 연결이 안 되거나 위키미디어 사진이면 비어 온다(12-25부터 비어 있었음). 위키미디어는 Special:FilePath/<파일>?width=1280 주소로 넣으면 됨
                      넓은 화면 오늘(2026-12-29 사용자 요청): 윗줄 날짜 | 하루 띠, 아랫줄 오늘 일정 | 브리핑 | 마감. 폰·패드 세로는 브리핑 → 마감 → 일정 그대로
                      과목 = 색 + 모양: 수학 하늘 네모, 국어 주황 원, 화학 보라 육각형, 약속 초록 말풍선, 기타 노랑 세모, 학교 색 없이 점. 채움 학원, 테두리 자습, 점선 계획. 빨강은 마감에만, 주황 테두리는 Daily-boxing에서 온 칸
                      원본: claude.ai 디자인 시스템 '먹'(artifact b5b77ba7-4fc1-4891-a08f-942437b664aa). 폰(≤640px)은 이번 주가 요일별 줄. 오프닝·부팅·아침 영상·Daily-boxing 화면 자체는 그대로
                    - **2026-12-21 사용자 결정: 슬라이드 두 장만 남김 = 오늘(브리핑·마감·일정, brief.js) + Morning Brief(과학 뉴스, news.js).** ws.html·ws.js 다시 씀.
                      지운 것: 이번 주·NOW·TODAY·DEADLINES·PLANNER 슬라이드, engine/·sources.js·test/decide.mjs(판단 엔진), city.js·city/·bg.webp(배경). 커밋 400bf8b 에 남아 있다.
                      아래 줄 중 엔진·NOW·TODAY·DEADLINES·PLANNER·배경·이번 주 이야기는 그 전 기록이다
                      오늘 슬라이드: 창가 그림(art.js, 2026-12-20 시안 캔버스 '브리프 그림' Art-1~5. 날씨는 브리프 글의 낱말로, 18–7시는 새벽 그림) → 날짜 → 01 브리핑(briefs 마크다운)
                      → 02 마감(/api/today 의 deadlines = brief_deadlines + 일정 events kind=deadline, 60일 안 8개, D-DAY·D-n, 오늘·내일 빨강, 7일 안 파랑) → 03 오늘 일정
                      넘기기(2026-12-22 사용자 결정): Back/Next 버튼 없음, 휠로 넘기지 않음. 컴퓨터 = ←/→(뉴스 카드 먼저)·1·2 키·위치 표시, 폰 = 손가락. 마우스 기기(hover·fine)는 .sl-rail·.mb-deck 가로 스크롤 막음
                      모션·랙(2026-12-22): 바운스는 넣었다가 사용자가 불편하다고 해서 뺌. 넘길 때 줄·덱은 바로 옮기고 슬라이드·카드를 translate(--ease, 넘침 없음)로 미끄러뜨림(ws.js glide)
                      corner-shape 뺌, 슬라이드 will-change·contain, 그림 층 분리, 그림이 화면 밖이면 멈춤(.bf-art.off), 큰 흐린 그림자 줄임
                      디자인(2026-12-22 사용자 선택 '시안 A 종이'): 플랫. 밝은 종이 #ecebe5·#fbfaf6, 잉크 #141414, 바하마 블루 #026395, 경고 빨강 #d32f1e. 그림자·유리·번짐 없음(Morning Brief .mb-bg 숨김).
                      창가 그림 색은 ws.html 끝 블록이 art.js 의 색 속성을 CSS로 덮어 칠한다. 시안 B 잉크·C 블록은 미리보기에만 있었다
                      Morning Brief 번짐 = 멈춘 그라데이션 두 겹(news.js meshBg, opacity만 바뀜). 사진 Ken Burns 없음. 1180px 이상은 두 장 나란히(넘기기 없음). 첫 화면 늘 오늘, 키 1·2
                      가볍게: backdrop-filter·filter:blur·배경 사진·늘 도는 큰 애니메이션 없음. 그림 움직임은 지금 슬라이드일 때만
                    - 2026-12-17 사용자 결정: 예전 판단 화면(/decide/ index.html·app.js)과 홈 아이콘(DEC-09)을 지움. /decide/·/decide 는 Worker가 /decide/ws 로 302. WS만 남음(따로 설치하는 PWA)
                    - sabathiaWS 저장소는 정리함: 코드 전부 지우고 예전 Pages 주소(/, /ws/)를 이쪽으로 넘기는 페이지 + 옛 서비스 워커 정리만 남김. "둘 다 고칠 것"은 이제 없음(boot.js 머리 주석에 그 문구가 남아 있음)
                    - engine/: 순수 모듈(time·config·planner·capacity·simulate·decide). test/decide.mjs(명세 §11 완료 기준 + 어댑터). 엔진·sources.js·compute()는 화면 개편과 무관하게 그대로
                    - sources.js: 다른 앱 기록을 읽기만 한다. 15577 blockplanner.v1(블록 = 작업, 문풀은 est·정리/인강은 dur, 사용자가 누른 progress만 반영, 고정 블록은 날짜별로 펼침·자습/schoolOff 반영, log로 과목별 오차 보정 5건부터, D-day가 시험이면 시험 집중), /api/events(시각+끝 시각 일정 = 바쁜 시간, 할 일·마감 = 마감 목록. 예상 시간을 넣거나 15577 블록과 연결해야 계산에 들어감), projects.v1(진행 중 프로젝트의 다음 단계, 예상 60분 임시), exam.v1(이번 주 남은 할 일 수 = 과목 필요도. 주차 날짜는 /exam/ WEEKS와 같이 바꿀 것)
                    - decide.v1(settings: 요일별 기상·취침·시험 목록·지연 분·기준, ov: 항목별 마감 연결·남은 시간·종류·예상 시간)은 WS가 읽기만 한다. 고치던 화면(예전 판단)을 지워서 지금은 화면에서 바꿀 곳이 없음(기본값 사용). 필요하면 WS에 설정 시트를 새로 만들 것
                    - 완료·진행률·블록 시간은 15577에서, 마감은 일정 앱에서 바꾼다(WS는 15577 기록을 쓰지 않음)
                    - 화면 = 가로로 넘기는 슬라이드 4장(2026-12-17, 시안 https://claude.ai/artifact/DGkXQJc6XRmgYQX6JMDhuG): NOW → TODAY → DEADLINES → PLANNER(순서 고정). 창 관리(접기·크게 보기·닫기·정돈/자유 모드·끌기·독·scrim·첫 화면 안내 #brief)는 전부 없앰
                      .sl-rail(overflow-x:auto, scroll-snap x mandatory, 슬라이드마다 snap center·snap-stop always). 슬라이드 폭 --sw: 가로·세로 태블릿 min(860px, 100vw-120px), 폰(<600) 100vw-40px. 양옆 여백 = (화면-폭)/2 라서 지금 슬라이드 = scrollLeft / (폭+간격) 반올림
                      지금 슬라이드만 .cur, 나머지는 opacity .4 · scale .96. 옆 슬라이드를 누르면 그쪽으로. 슬라이드 안(.wb)만 세로 스크롤(overscroll contain)
                      아래 위치 표시(.sl-pips): 막대 4개 + 이름(폰은 지금 것만), DEADLINES에 마감 위험 수(R.risks.exp.length) 빨간 숫자. 누르면 smooth 이동(동작 줄이기면 즉시) + pushState
                      주소 ?v=now|today|dl|pl. 넘길 때 replaceState, 위치 표시 누를 때만 pushState(뒤로가기 = 이전 슬라이드). 해시(#city·#noboot)는 건드리지 않음. 첫 화면은 항상 NOW(?v=dl로 열어도)
                      PC: 휠 세로 굴림 = 슬라이드 안을 먼저 내리고 끝이면 한 장 이동(300ms 관성 무시, 450ms 간격). ←/→, 1–4 키. Esc = PLANNER 편집 닫기
                      터치: 처음 움직임이 세로면 손 뗄 때까지 .ylock(가로 넘기기 잠금) — 세로 스크롤 중 옆으로 안 넘어가게
                      CSS 클래스 이름 주의: .rail(마감 줄 색 막대)·.pips(NOW 15분 칸)·.strip·.track 은 원래 있던 이름이라 슬라이드 쪽은 .sl-rail·.sl-pips
                    - NOW 슬라이드 맨 위 = '지금 할 일' 제목(예전 #brief 내용: R.card.title·message + 다른 공부에 쓸 시간). NOW만 밝은 유리 카드
                    - TODAY = Remainbar(2026-12-17, sabathiaWS 11/26 변경을 옮김): 큰 숫자 = 취침 전 다른 공부에 쓸 예상 시간 = 남은 가용 시간 - 오늘 남은 15577 블록 - 블록 밖에 더 필요한 숙제(엔진 today_.work.exp 중 블록 몫을 뺀 것). progress 막대 + 범례 3개(ws.js remainOf). 예전 1시간 타일은 없앰
                    - '안하면 병신'(must.js, 닫을 때 확인·나갈 때 알림)은 2026-12-17 사용자 결정으로 지움(sabathiaWS 11/26과 같게). localStorage sabathia.ws.must 는 남아 있어도 안 씀
                    - 배경(2026-11-19 사용자 요청 'Unsplash에서 하나'): bg.webp = Unsplash aHQMMwWUdWE(ran liwen, 밤하늘 아래 설산과 호수, 2732px webp 47KB). 주소 끝 #city 면 예전 도시 24시간
                    - 예전 배경 city.js(#city 일 때만): 같은 도시 2시간 간격 사진 12장(city/00.webp … 22.webp, 옆으로 누운 원본을 CSS가 회전)을 지금 시각에 맞춰 두 장씩 섞는다. #city=14 로 미리보기. sw.js가 /decide/city/ 를 따로 캐시(sabathia-city-1, 처음 볼 때 받음)
                    - PLANNER = 진짜 15577(2026-11-19 시안 C): 평소엔 요약, 블록을 누르면 PLANNER 슬라이드 안에서 iframe /plan/?embed=1 의 그 블록 편집 시트(부모가 postMessage {sab:'plan-edit', id}, 처음엔 &edit=). '15577 편집' 버튼은 그날 화면, '요약으로'·Esc로 닫음. 여는 동안 넘기기 잠금(.sl-rail.locked = overflow-x hidden, 위치 표시·키도 막고 안내). 같은 주소라 기록이 하나이고 15577이 저장하면 storage 이벤트로 WS가 다시 계산. 15577을 베끼지 않는다. 안의 15577은 밝은 그대로(사용자 결정)
                    - /plan/?embed=1: Sabathia 줄·전체 화면 버튼 숨김, 큰 날짜 줄임. 같은 주소에서 온 메시지만 받음
                    - **오프닝(2026-12-29 사용자 요청 'PIN 입력 지우고 터치하면 입자가 모여 돌며 로고로'): opening.js.** 4자리 PIN 판은 커밋 8ca1f38 의 pin.js. 처음 시안 https://claude.ai/artifact/G44GviHhRNxHUMKY6qKwbp
                      WS를 열 때마다 나온다(2026-12-26 사용자 결정, src/lock.js asksOpening). 뒤에 켜 둔 채 1분 넘게 나갔다 와도 새로 연다(ws.js leftAt)
                      서버가 ws.html 에 <html data-lock="touch"> 를 붙여 줌(저장 금지) → 터치 → POST /lock(step=touch)로 등록한 기기인지 확인하고 하루 쿠키 → window.sabPin.ok 가 풀리면 ws.js 가 데이터를 불러옴
                      흐름: 별 → 성운 NGC 5189 → 터치 → 사진은 제자리에서 가루로 부서지고 입자가 바깥으로 밀렸다가 끌려와 도는 공 → 힘이 빠지며 'Sabathia WS' 글자로 펴져 정면에서 멈춤(3초) → 머리줄 로고(#wsLogo) 자리에 내려앉음. 여는 도중 한 번 더 누르면 건너뜀. 키보드는 Enter·Space·숫자
                      사용자 결정(2026-12-29): 로고에 컨택트맵 그림을 쓰지 않는다(오프닝·머리줄 모두 글자만). 사진이 통째로 도는 것처럼 보이면 안 됨('짜쳐'). 관성 느낌(무거운 입자가 뒤늦게 따라옴, uVel)
                      사용자 결정: 바운스·흔들림·튀어나옴 금지('촌스러'), 성운 색은 오프닝에서만, 마지막 로고는 원래 Sabathia 색
                      logo.js: 로고 그림 하나를 오프닝과 머리줄이 같이 씀. 비율은 logo.js 에서만 고칠 것
                      WebGL 하나에 프로그램 둘(사진 가스 + 입자 약 1만 6천). 느리면 해상도를 1.25배까지 낮춤. 실기기(A17) 속도는 아직 확인 못 함
                      연결이 끊기면 다시 성운으로 풀리고 '연결을 확인해 주세요'. WebGL·사진이 없거나 동작 줄이기면 멈춘 로고. 오류가 나면 /lock?plain=1 로 오프닝 없이 연다
                      소리 boot.mp3 는 터치할 때, 켬/끔은 localStorage sabathia.ws.snd. 사진 ngc5189.webp: NASA, ESA, Hubble Heritage Team. 왼쪽 위 출처 글을 지우지 말 것
                      opening.js 를 크게 바꾸면 ws.html·sw.js SHELL 의 ?v= 숫자를 같이 올릴 것
                    - **아침 영상(2026-12-27, 사용자 요청 '아침에 처음 켜면 나오게'): film.js + film/.** 04~12시(한국 시각)에 이 기기에서 그날 처음 열면 오프닝이 걷힌 뒤 전체 화면으로 나온다. 브리핑(내 하루) → 브리프(세상 소식) → 저절로 닫힘.
                      닫기 = 닫기 버튼·Esc·뒤로가기. 다시 보기 = '01 브리핑' 줄의 '영상 보기'(오늘 영상이 있을 때만 보임). 본 날은 localStorage sabathia.ws.film, 소리 켬/끔은 부팅과 같은 sabathia.ws.snd
                      영상은 mp4가 아니라 캔버스에 그리는 JS 코드. D1 films(date, kind briefing|brief, js, updated_at)를 예약 작업 '오늘의 브리핑 새로 만들기'(06:43 KST)가 채운다. 원본·제작 규칙(guide.txt)은 아티팩트 https://claude.ai/artifact/BxtYWRsSvLx9NFQXPhvBjw
                      **영상 코드에는 일정이 들어 있다. 이 저장소는 공개라 절대 커밋하지 말 것.** 그 코드는 sandbox iframe(allow-scripts만) + CSP 안에서만 돌린다(쿠키·/api 못 봄). 이 격리를 풀지 말 것
                      film/lib.js(펭귄·동작)·sound.js(재즈·효과음)·piano.js(Salamander Grand Piano, Alexander Holm, CC BY 3.0)는 아티팩트와 같은 파일. 한쪽을 고치면 다른 쪽도 같게
                      실기기(A17) 속도는 아직 확인 못 함
                    - (2026-12-29 지움: 컨택트맵이 나와서. 표시가 없으면 WS가 바로 보인다. 커밋 fc26379 에 있음) 부팅 화면(2026-11-20, 사용자 시안 'Sabathia WS — Boot' 그대로): boot.js + boot.mp3. ws.html <body> 맨 앞에서 불러 덮개를 깔고, 컨택트 맵이 피어남 → 빛 → 작아지며 'Sabathia WS' 글자 → 4.3초에 WS(#stage, 첫 슬라이드 NOW)로. 열 때마다 나온다. 소리는 자동 재생을 시도하고, 막히면 부팅 중 첫 터치 때 그 위치부터 재생. #noboot 이면 건너뜀
                    - 따로 설치(2026-11-21): ws.html은 자기 매니페스트 decide/ws.webmanifest(id·start_url /decide/ws, scope /decide/, 이름 Sabathia WS). 아이콘은 리퀴드 글라스 남색 아이콘(decide/ws-icon-*.png = public/icon-*.png 사본). sw.js는 /decide/ws(리다이렉트 없는 주소)를 미리 캐시
                    - 확인(2026-12-17, Playwright 390×844·820×1180·1366×1024): 첫 화면 NOW, 넘기면 한 장 멈춤·위치 표시·주소, 비스듬한 세로 스크롤에 안 넘어감, 편집 중 잠김, 다른 탭 저장 → 배지 바로 갱신. 실기기(안드로이드·아이패드) 손맛은 확인 안 함
                    - 동기화 없음(기기마다 decide.v1)
                    - 뒤 흐림 없음(2026-12-18): 슬라이드·뉴스 카드의 backdrop-filter가 슬라이드 안 세로 스크롤을 끊어서 뺐다(태블릿 에뮬레이션 평균 33ms·느린 10% 83ms → 16.7ms). 대신 색을 조금 진하게(슬라이드 .87, NOW .93). 다시 넣지 말 것
                    - 오늘 · 이번 주 슬라이드(2026-12-17, 사용자 요청): 슬라이드 6장 = 오늘 → 이번 주 → NOW → TODAY → DEADLINES → PLANNER, 첫 화면 = 오늘. ?v=brief|week, 키 1–6
                      brief.js가 /api/today·/api/week 를 읽는다(쓰지 않음, 기기에 저장하지 않음, 10분마다·돌아올 때 다시). 위 = 오늘 일정(하루 띠 06–24 + 시간순 줄, 종일 먼저, 진행 중·다음 = 파랑. 겹침 표시는 2026-12-18 사용자 결정으로 없앰), 아래 = 브리프 마크다운(작은 안전 렌더러: 전부 이스케이프, 링크는 http(s)만). 데이터 없으면 '아직 오늘 브리프가 없어요'
                      종류(kind) 표시: 학교 흰 면 · 학원 회색 면 · 계획 테두리 · 시험 빗금 · 그 밖 어두운 회색(디자인 언어가 파랑·빨강 외 색을 막아서 회색 단계로 나눔)
                      ?date=YYYY-MM-DD 로 그날을 오늘로 보고 확인(API도 같은 꼬리). test/brief.mjs
                    - Morning Brief 슬라이드(2026-12-17, 사용자 요청 '새 윈도우'): 슬라이드 7장 = 오늘 → Morning Brief → 이번 주 → NOW → TODAY → DEADLINES → PLANNER. ?v=news, 키 2(1–7)
                      news.js가 /api/news 를 읽는다(쓰지 않음, 메모리에만, 30분마다·돌아올 때 다시). test/news.mjs
                      2026-12-18 사용자 요청 '기존 아티팩트 모양 유지': 아티팩트 'Morning Brief · Glass'(https://claude.ai/artifact/BWPTE2aJHyp1RMw7GCUWrh) 모양 그대로 다시 그림
                      어두운 바탕 + 카드마다 색이 바뀌는 번짐 3개, 'Morning' + 'Issue NN · Fri, Dec 18' + 진행 막대, 옆으로 넘기는 유리 카드(사진 Ken Burns · 종류 · 제목 · 문단 · Why it matters · Source), 끝에 Question of the day, 아래 Back/Next(마지막 Done = 다음 슬라이드 '이번 주')
                      이 슬라이드만 WS 머리줄(.sh)을 숨기고 아티팩트 강조색·글꼴(Inter·JetBrains Mono·Noto Sans KR)을 쓴다(디자인 언어 예외). 폭 560px 가운데
                      휠·←/→ 는 카드를 먼저 넘기고 끝 카드에서 옆 슬라이드로(ws.js newsStep). 터치는 안쪽 덱이 끝에 닿으면 바깥 줄로 이어진다
                      카드 색은 데이터 colors[3]·accent, 없으면 아티팩트 5색을 순서대로. 질문·호 번호는 cards_json 이 {cards, question, issue} 일 때. issue 가 없으면 서버가 쌓인 날 수
                      기사 카드 길게 누르기(2026-12-18, 0.5초, 10px 넘게 움직이면 취소): 진동 30ms + 강조색 글로우 + 코드 복사 + 토스트 '복사됨 · 코드'. 질문 카드에는 없음
                      코드 = MB-YYYYMMDD-N (news.js cardCode): D1 news_briefs 의 그 날짜 행, cards 의 N번째(1부터). Claude가 이 코드를 받으면 그 행을 읽어 기사를 찾는다
                      클립보드가 사용자 동작 없이 막히면 손을 뗄 때 다시 복사. 카드 글자는 길게 눌러 선택되지 않게 user-select:none
                    - **숙제 task(2026-12-29, 사용자 요청 'task시스템').** Daily-boxing 웨이브 = 진짜 숙제. src/tasks.js(/api/tasks) + tasks.js(분량 나누기, 화면·검사 공용) + D1 tasks·academies(migrations/0005). 답·완료 입력은 Task 화면에서
                      답할 것: status ask(범위 모름) 또는 마감 지난 open. 채우면 <id>-1… 로 새 줄, 원래 줄은 filled. 하루 분량 = 남은 번호 ÷ 남은 날(마감 날 빼고), 한 문제 3분, 1시간 단위로 올려 번호를 더 채움
                      빈 시간 규칙(사용자 결정, boxing.js): 10~22시, 1시간 이상만, 이어진 시간은 자동으로 안 나누고 '나누기'로 직접(localStorage ws-box-cuts:<날짜>), '과제·복습'·'학원 숙제' 일정은 빈 시간. 인강은 블록이 아니라 인강 일정 줄의 체크
                      같은 날 사용자 결정: **Task와 Daily-boxing은 따로.** Task = WS 네 번째 슬라이드(task.js·task.css, 키 4, 흐르는 라벨 .tape는 장식, 학원별 목록). 위계 셋(사용자 의견 '어디에 시선을 둬야 할지 모르겠다'): 마감이 가장 가까운 숙제 하나(.now, 고리 + 큰 이름 + 버튼) → 학원 이름 → 숙제 줄(이름|범위|남은 날, 마감 순, 누르면 열림). 색 채움과 큰 글자는 .now 에만, 라벨은 무채색으로 얇게. 탭의 빨간 숫자 = 답할 것 수
                      Daily-boxing(box.html, '먹')은 시간에 놓기만. Task 오른쪽 위 버튼이나 이번 주의 오늘 칸으로 연다. 캘린더로 넘어간 블록은 오른쪽 끝 주황 띠
                      모양 규칙(2026-12-30 사용자 요청 '깔끔하게, 너무 직선만 쓰지 말고'. 그 전의 비스듬히 자른 면은 '짜친다'고 해서 전부 뺌): 둥근 판(28px)과 알약 버튼, 세운 글자, 구분선 대신 간격. 색은 과목 점·고리와 옅은 블록 면에만, 흰 채움은 '끝냈다' 하나, 빨강 글자는 급한 마감, 주황은 캘린더. 숙제 줄은 동그라미를 누르면 끝난 것. Task(task.css)와 Daily-boxing(box.html)은 같은 색 변수를 쓴다. box-911.jpg·glass.js는 이제 안 씀
                      **손 덜 가게(2026-12-30 사용자 의견 '숙제 추가하고 타임박싱하기가 너무 번거로워'):** ① Task 맨 위 한 줄 입력 → tasks.js parseAdd(학원·교재·번호·마감 읽기, 쉼표로 여러 개) → /api/tasks op add(되돌리기 unadd). 그 학원의 ask 가 하나면 그 답으로 채운다. 마감을 안 쓰면 다음 수업 날(ask 의 due) 또는 일주일 뒤
                      ② Daily-boxing 을 열면 배치안이 이미 채워져 있다(boxing.js autoPlace: 마감 순서, 들어가는 가장 이른 칸, 칸은 안 나눔). 손대기 전에는 저장 안 함, 뺀 것은 다시 안 넣음(localStorage ws-box-seen:<날짜>). Confirm을 눌러야 캘린더로. 마감 지난 open 도 블록으로 나온다. 오늘 이미 시작한 블록은 지난 일정으로 굳힌다. 오늘 빈 시간이 없으면 내일을 연다
                      숙제를 모으는 것은 예약 작업이 카톡 시트를 읽어 D1에 넣는다. 카톡 내용은 이 공개 저장소에 적지 말 것
docs/design-language.md  디자인 언어 v1.0 + 12장(홈 아이콘 예외) + 13장(Sabathia 공통) + 14장(움직임)
public/keys.html    폰에서 VAPID 키/토큰 생성 (브라우저 안에서만 생성)
src/brief.js        /api/today(오늘 브리프 + 일정 + deadlines, 2026-12-21)·/api/week(7일, 날짜별, WS는 더 안 씀). D1 briefs·gcal_events 를 읽기만 한다. 날짜는 Asia/Seoul
                    표는 외부(Claude)가 매일 아침 채운다(쓰기 API 없음, Cloudflare D1에 직접). 일정 표 이름이 gcal_events 인 것은 같은 DB에 Sabathia 일정 표 events(열이 다름)가 이미 있어서
                    migrations/0001_brief_calendar.sql(+ ensureTables). 2026-12-17 원격 DB에 적용함
src/news.js         /api/news(오늘 과학 뉴스 카드). D1 news_briefs(date PK, cards_json, updated_at)를 읽기만 한다. 날짜는 Asia/Seoul, ?date= 확인용
                    cards_json = 카드 배열(또는 {cards:[…], question, issue}). 카드 {title, kind, body:[문단], summary, why, source:{name,url}, image:{url,alt,credit,link}, colors:[#3개], accent:#}. body 없으면 summary 를 빈 줄로 나눔. 비슷한 이름(headline, category, paragraphs, why_interesting, source_name/url, image_url)도 받음
                    채우는 곳: 예약 작업 'WS 아침 데이터 채우기'(06:37 KST)가 아티팩트를 읽어 넣는다
                    서버가 모양을 맞추고 링크·이미지는 http(s)만 남김. 제목 없는 카드는 버림. /api/today·week 처럼 늘 잠금
                    migrations/0002_news_briefs.sql(+ ensureTables). 2026-12-17 원격 DB에 적용함
src/film.js         /api/film(오늘 아침 영상 코드). D1 films 를 읽기만 한다. ?date= 확인용. 늘 잠금. migrations/0004_films.sql(+ ensureTables). test/film.mjs
src/lock.js         잠금(2026-12-17, 2026-12-29 PIN 없앰). 기기마다 처음 한 번 긴 비밀번호(Worker secret WS_CODE)로 등록(sab_dev 180일). 그 뒤로는 묻지 않고, 오프닝을 터치하거나 /lock 에 오면 하루 쿠키(sab_lock, 다음 새벽 4시까지)
                    IP마다 15분에 10번 틀리면 막음(lock_try). 이 기기 등록 풀기 /lock?out=1, 모든 기기를 풀려면 WS_CODE 변경. test/lock.mjs. D1 settings k='ws_pin' 은 남아 있어도 안 씀
                    등록한 기기에는 /decide/* 정적 파일을 하루 쿠키 없이도 준다(개인 데이터 없음). 데이터(/api/*)는 하루 쿠키나 토큰이 있어야 한다
                    잠그는 곳(/api/news 포함): /decide/* 화면 전부(매니페스트·아이콘만 공개, wrangler.toml run_worker_first) + /api/* 전부(/api/vapid·version 제외)
                    /api/* 는 Bearer API_TOKEN 또는 쿠키. WS_CODE·API_TOKEN 둘 다 없으면 예전처럼 열림(단 /api/today·week 는 늘 닫힘). /lock?out=1 = 이 기기 잠그기
                    sabathia.js 가 잠금 401(X-Sabathia-Lock)을 보면 위쪽 띠 '잠겨 있어요 [열기]'. sw.js는 /lock 을 건드리지 않고 /decide/* 화면은 네트워크 먼저
                    Cloudflare Access는 대시보드(Zero Trust)에서만 켤 수 있어 이 방식으로 함. 쓰려면 Access를 켜고 이 잠금은 그대로 둬도 됨
src/index.js        /api/* 라우터: API_TOKEN 확인(/api/vapid 제외) → 테이블 준비 → events / projects / notify. scheduled() 1분 cron은 notify.tick()
src/util.js         json·httpError·readBody·authorized, ensureTables(모든 테이블을 첫 요청·첫 cron 때 자동 생성)
src/notify.js       알림: /api/subscribe·unsubscribe·test, /api/notify(설정), /api/repeats(반복 알림), /api/reminders(한 번짜리, 화면 없음)
                    tick(): 시작 전 알림 · 아침 요약 · 전날 저녁 · 반복 알림. 후보 고르기는 순수 함수 candidates()(test/notify.mjs). 시각은 한국 시각(UTC+9 고정)
src/projects.js     /api/projects/sync 장부 동기화 (merge.js로 항목 단위 합치기, 지운 것은 deleted 줄로 180일 보관) + 마감·단계 날짜를 일정에 맞춤
src/webpush.js      RFC 8291(aes128gcm) + RFC 8292(VAPID), WebCrypto만 사용
schema.sql          참고용 (subscriptions, reminders, events, settings, repeats, push_log, projects)
src/events.js       /api/events 일정 API
public/llms.txt     AI용 안내, public/openapi.json 일정 API 명세(둘 다 토큰 없이 공개). 홈·일정 <head>에 rel=alternate·service-desc 링크. /api/* 는 CORS *
                    MCP(/mcp)는 2026-11-17에 넣었다가 같은 날 사용자 요청으로 지움
                    구글 드라이브 사본: 내 드라이브/GCOO/일정/'Sabathia 일정' 스프레드시트(id 1MsiGvcJP3z6kbc7wu4Jjof2lof0jYahbPB8c_WdCnV4). /api/events 전체를 표로 덮어씀(Worker는 드라이브에 못 씀, Claude 세션이 드라이브 커넥터로 올림)
public/schedule/    일정 PWA (홈·캘린더·일정·설정). 디자인 언어 v1.0. ?theme=projector&kiosk=1 은 책상 프로젝터용
openclaw-skill/     OpenClaw 스킬 sabathia-schedule (SKILL.md + sched.mjs). PC의 OpenClaw가 이걸로 일정을 넣는다
android/            홈 런처 앱(WebView, JS 브리지 window.Jarvis: launch/apps/open). Actions가 빌드해 릴리스 'launcher'에 jarvis.apk 게시
test/               notify.mjs(알림 고르기), merge.mjs(장부 합치기), ece.mjs(암호화), vapid.mjs(JWT 서명, .dev.vars 필요) 검증 스크립트
```
- 알림(2026-11-10): 일정 앱 설정 → 알림. 구독은 기기마다, 설정(lead 분·am·pm, D1 settings k='notify')과 반복 알림(repeats)은 서버에 하나. 기본값 10분 전 · 07:30 · 20:00. 같은 알림은 push_log 키(lead:<id>:<날짜T시각>, am:<날짜>, pm:<날짜>, rep:<id>:<날짜>)로 한 번만
- 장부 v2(2026-11-10, 계획서 https://claude.ai/artifact/7NoqWBYbB8WGbQefaufZ3U 1단계): 카드를 누르면 상세(단계·기록·자료 탭). 폰·세로는 화면을 덮는 판(history.pushState로 뒤로가기에 닫힘), 1000px 이상은 왼쪽 목록 440px + 오른쪽 상세
  - 프로젝트 모양 v: 2 — cat(report·school·academy·research·code·personal, 일정 묶음과 같은 이름), steps[{id,t,done,due,note,doneAt}], log[{id,at,kind(auto·memo·decision·block),t}], links[{id,url,title,kind(paper·link)}]. 숫자 칸(events·papers·decisions)은 없앴고 값이 있었으면 기록에 '예전 숫자 칸' 한 줄
  - 저장 이름은 projects.v1 그대로(홈 아이콘이 읽음). normalize()가 어떤 모양이 와도 v2로 맞추고 updated는 건드리지 않는다. 처음 옮길 때 projects.v1.bak에 원본
  - 새 프로젝트는 종류별 기본 단계(TPL)와 코드 접두어(RPT·SCH·ACA·EXP·CODE·PER). 자료 칸은 DOI·PMID만 넣어도 링크로. '논문 리더용으로 복사' = Paper-reader profile/my-projects.md 형식
  - 서버 프로젝트 한도 200KB(src/projects.js MAX_BYTES). 자동 기록은 100줄까지
- 장부 2단계(2026-11-10): 사용자 결정 — 종류는 6개 다, 숫자 칸 없앰, 집중에 프로젝트 고르기 넣음, 손 안 댄 알림 7일
  - 합치기: public/projects/merge.js 하나를 화면(<script>)과 서버(import)가 같이 쓴다. 항목마다 u(고친 시각), 단계 o(순서), 칸은 fu, 지운 항목은 del{id:시각}. 두 기기에서 고쳐도 둘 다 남는다(test/merge.mjs)
  - 마감 연결은 서버가 한다(/api/projects/sync 안 reconcileEvents): 프로젝트 마감 prj-<id>(deadline), 날짜 있는 단계 prj-<id>-<단계 id>(task, 묶음은 report·school·academy만). source '장부'인 것만 고치거나 지운다. 일정에서 그 할 일을 끝내면 다음 동기화 때 단계도 끝남(기록에 '(일정에서)'). 화면의 linkEvents·dueSynced·projects.evdel은 없앰
  - 집중: 왼쪽 위 '프로젝트 고르기'(aerofocus.prj). 장부 상세 '집중' 버튼 = /focus/?prj=<id>. 끝나면 projects.focus 줄에 {id: f+끝난 시각, pid, min} → 장부를 열 때 기록(kind focus, min)으로 옮김. 그 기기에서 장부를 열어야 올라간다
  - 알림: 아침 요약 끝에 '7일 넘게 그대로 — …'(진행 중 프로젝트, notify.js STALE_DAYS). 일정이 없으면 '장부' 알림 하나. 단계 날짜는 일정으로 올라가므로 전날 저녁 알림에 같이 나온다
  - 홈: 오늘 시각 있는 일이 없으면 '다음' 칸(폰)·다음 줄(가로)에 장부의 다음 할 일. 세로 화면 '오늘 할 일'에는 날짜 없는 다음 할 일 3개(today.js projects())
- 장부 동기화(2026-11-10): 이 기기 저장(projects.v1)이 먼저, 고치면 1.5초 뒤 /api/projects/sync. 예시 프로젝트는 demo: true 라 올리지 않고 진짜 프로젝트가 생기면 사라짐. 지운 것은 projects.gone, 마감(due)은 일정에 id prj-<id> 마감으로 올림(dueSynced로 한 번만), 일정에서 지울 것은 projects.evdel
- 백업: 장부·수업 녹음 화면의 내보내기/가져오기(.json)
- Worker 'ws'(Cloudflare)는 sabathiaWS 저장소의 예전 배포(ws.oasilsu0829.workers.dev). WS 기준은 이 저장소 /decide/ws. sabathiaWS 정리 브랜치를 병합하면 그쪽은 이 주소로 넘기는 페이지만 남는다
- 토큰 이름은 API_TOKEN 하나(keys.html·gen-keys도 이 이름). 주소·토큰은 일정 앱 설정의 sab.base·sab.token을 홈·장부가 같이 읽는다
- 일정 묶음(2026-11-08): 오늘·일정 탭 위에 요약 3칸 + 묶음 카드 3개(보고서 제출 / 학교 수행 / 학원 수행). 일정마다 `cat`(report·school·academy·none, D1 열은 첫 요청 때 ALTER로 추가). 비어 있으면 제목·메모로 짐작(학원 → 학원 수행, 보고서|리포트|레포트 → 보고서, 수행 → 학교 수행). 묶음에 든 할 일은 아래 '할 일' 목록에서 빠지고, 마감·일정은 타임라인에도 남는다. 상세 시트에서 묶음을 바꾸면 바로 저장
- /api/* 전체(/api/vapid 제외)는 Worker에 secret `API_TOKEN`이 있으면 Bearer 토큰 필요. OpenClaw는 PC 사용자 환경 변수 SABATHIA_TOKEN으로 읽는다(토큰을 채팅·설정 파일에 쓰지 않기)
- 리마인더 시각은 UTC ISO 문자열로 저장

- 런처 WebView는 웹 푸시 미지원 → 알림은 크롬 PWA로 받음
- 런처 APK는 뒤로가기 때 window.onJarvisBack 만 부른다(WebView history 안 씀). 앱 페이지는 Sabathia.back 으로 시트를 닫고, 없으면 홈으로 간다

## 다음 기능 (예정)
- 시험대비: 시안 없이 바로 만들었다. 써 보고 바꿀 곳을 물을 것. 안 한 것 — 백지테스트·마감선·시험 날짜를 일정(알림)에 올리기, 홈 '오늘 하루'에 이번 주 할 일 띄우기, 수요일 10시가 오전인지 밤인지 미확인
- 장부 3단계(계획서): 주간 돌아보기, 날짜 축 보기, OpenClaw로 단계 추가·수업 노트 과제 보내기. 1·2단계를 2주쯤 써 본 뒤 고르기로 함
- 장부 상세 화면은 시안 없이 바로 만들었다(사용자가 '코딩 시작'). 써 보고 바꿀 곳을 물을 것
- 15577 블록 시작 알림(블록은 Firestore·기기에 있어 서버 cron이 모름. 하려면 15577이 오늘 블록을 서버에 올려야 함)
- 홈 앱 격자: 앱 7개라 4칸 격자 둘째 줄이 3개. 배치 시안을 보여 주고 고르게 할 것
- 홈이 30초마다 일정 90일치를 통째로 받음 → 바뀐 게 없으면 304
- 페이지마다 v1.0 CSS 위에 theme.css가 !important로 덮는 이중 구조 정리

## 수업 노트 아티팩트 (2026-11-01)
- 수업 전사·정리 앱은 Sabathia PWA가 아니라 claude.ai 아티팩트로 만듦(사용자 결정: AI 정리를 API 키 없이 쓰려고). https://claude.ai/artifact/799cSCZn6VKRq2x2xBjxnY
- 원본 `artifacts/lecture.html`. 고친 뒤 같은 파일을 Artifact 도구로 다시 게시(주소 유지). capabilities: db(루트 read/write admin = 본인만), sample(Claude 호출)
- 아티팩트는 마이크가 막혀 있음(GitHub 조사: 아티팩트에서 마이크를 연 사례 없음, 이 계정 기능 목록에도 없음). 소리는 넘겨도 아티팩트 AI가 못 받아씀(글자·이미지만)
- 그래서 녹음은 Sabathia `/lecture/`(LEC-05)가 맡는다: 크롬 Web Speech 받아쓰기 → "복사하고 수업 노트 열기" → 아티팩트 첫 화면 "녹음 앱에서 받기" 칸에 붙여넣기. 전송은 클립보드(실패하면 .txt). 아티팩트는 다른 주소를 fetch할 수 없어 D1 경유는 불가
- 머리줄 형식 `[수업노트] 학교 · 한국사 · 2026-11-01 · 48:00` (녹음 앱 `header()` ↔ 아티팩트 `parseHeader()` 같이 바꿀 것)
- 녹음 앱 저장: localStorage `lecture.recs`(최대 40, 보낸 것부터 지움). 홈 아이콘 배지 = 아직 안 보낸 전사문 수. 홈 앱 격자가 4칸이라 5번째 아이콘이 둘째 줄에 혼자 있음(배치 바꿀지 사용자에게 물을 것)
- DB: lectures/{id}(mode, subject, date, title, summary, cards[{q,a,box,due}], hwDone), tx/{id}-{n}(전사문 6만 자씩), settings/subjects. 예시 문서 lectures/example, tx/example-0
- 정리: 1만 자 넘으면 구간별 정리 후 병합. 카드 복습은 상자 0~5, 간격 1·2·4·8·16일

## 사용자 선호
- 답변은 짧고 직접적으로. 이모지 쓰지 않기
- 모바일(안드로이드) 기준으로 안내. 다만 아이패드·컴퓨터도 많이 씀(가로 화면 중요)
- 디자인은 `public/theme.css`(시안 스타일 v2) + 디자인 언어 v1.0의 배치 규칙을 따른다. 시안을 여러 개 보여 주고 고르게 하는 방식을 좋아함. 질문은 적극적으로
