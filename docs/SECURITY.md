# discord-ai-assistant — 위협 모델 (SECURITY.md)

> 위험을 재는 기준. 기능을 더할 때 **신뢰 경계**를 먼저 본다. 상세 감사는 `agent-guardrail-gate` 스킬을 쓴다.
> 함께 보는 문서: `docs/architecture/SECURITY-DESIGN.md` (보안 계층·암호화·RBAC 상세)
> 최종 갱신: 2026-12-25

## 자산 (Assets)

- **법령·교육 지식** — `data/law-vectors.json`(68조항) · `data/law-db-extended.json` · `data/knowledge-graph.json` · `data/faq-seed.json` · `data/students.json` · `data/learning-progress.json`.
- **사용자 대화·교육 기록** — `data/analytics.json` · `data/feedback.json` · `data/response-cache.json` · `data/users.json` · `data/usage-stats.json`. 질문 안에 개인정보가 섞일 수 있다.
- **비밀 키** — `ANTHROPIC_API_KEY` · `DISCORD_TOKEN` · `NOTION_API_KEY` · `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REFRESH_TOKEN` · `YOUTUBE_API_KEY` · `LAW_API_ID` · `SLACK` 봇 토큰 · `KAKAO_REST_API_KEY`.
- **관리자 토큰** — `ADMIN_API_TOKEN` (대시보드 `/api/admin/*` · `/api/history` 문).
- **암호화 키 저장소** — `data/.keystore` (AES-256-GCM, scrypt 파생 키).
- **실행 로그** — `logs/` (채널·사용자 식별자가 남을 수 있어 `.gitignore` 로 저장소에서 뺐다).

## 행위자 (Actors)

| 행위자 | 들어오는 길 | 권한 |
|---|---|---|
| 수강생 · 일반 사용자 | Discord 봇 · 카카오 스킬(`POST /kakao/chat`) · 슬랙 | RBAC 2(Student) · 3(Guest) |
| 강사 · 교육 담당자 | 같은 채널 + 대시보드 | RBAC 1(Instructor) |
| 관리자 · 운영자 | 웹 대시보드 (`/dashboard?token=` → HttpOnly 쿠키), `X-Admin-Token`/`Bearer` 헤더 | RBAC 0(Admin) |
| 다른 AI 에이전트 | MCP 서버(`mcp-server/index.ts`, 도구 103개) | 도구가 정한 범위 |
| 외부 서비스 | Anthropic · Notion · Google · YouTube · 국가법령정보 API | 응답을 신뢰하지 않는다 |
| 공격자 | 공개 저장소 열람자 · 무인증 HTTP 요청자 · 프롬프트 인젝션을 심은 입력 | 없음 |

## 신뢰 경계 (Trust boundaries)

- **채팅 입력** (Discord·카카오·슬랙) — 사용자가 쓴 문장은 믿지 않는다. `sanitizeInput`(제어문자·HTML 태그 제거, 4096자 제한, `src/security/index.ts`)을 거친다.
- **대시보드 HTTP** (기본 포트 3000) — `/api/admin/*` 와 `/api/history` 는 `src/dashboard/access.ts` 가 `ADMIN_API_TOKEN` 을 요구한다. 토큰이 없으면 **항상 403** (닫는 쪽이 기본값). 비교는 길이가 같을 때만 `timingSafeEqual`.
- **웹훅** (`/webhook/*`) — `src/webhook/gateway.ts` 가 서명을 `timingSafeEqual` 로 대조한다.
- **외부 API 응답·검색 결과** — 프롬프트에 넣기 전에 데이터로만 다루고, 지시로 따르지 않는다.
- **MCP 도구 호출** — 도구 이름과 인자를 화이트리스트(`TOOLS`)로 제한한다.
- **환경변수** — `.env` 는 `.gitignore`에 있고 저장소 밖(비밀 금고)이 원본이다.

## 위협 (Threats · STRIDE)

| STRIDE | 위협 | 지금의 막이 |
|---|---|---|
| Spoofing | 무인증으로 관리자 API·대화 이력 호출 | `access.ts` 토큰 게이트 — 미설정 시 403, `?token=` 은 HttpOnly 쿠키(HMAC)로 바꾸고 주소에서 지운다 (커밋 `7ce5b5e`) |
| Tampering | 웹훅 위조 · `data/*.json` 변조 | 웹훅 서명 대조, 데이터에 평문 키 저장하지 않음(AES-256-GCM 키스토어) |
| Repudiation | 누가 무엇을 물었는지 추적 불가 | 감사 로그(JSONL), 요청 ID·레벨별 로거 |
| Information disclosure | 대화 이력에 섞인 개인정보 · 로그의 채널·사용자 식별자 | 공개 저장소에서 `logs/` 제외 · 시드 데이터 가명 · PII 마스킹 · 공개 전 `grep` 비밀 점검 |
| Denial of service | 대량 요청 · 거대 입력 | RBAC 등급별 레이트 리미터(Admin 100 · Instructor 50 · Student 20 · Guest 10 req/min), 입력 4096자 제한 |
| Elevation of privilege | 프롬프트 인젝션으로 도구·권한 넘기기 · RBAC 우회 | RBAC 4등급(`src/security/rbac.ts`), 도구 화이트리스트, 외부 응답은 데이터로만 |

가장 위험한 셋: (1) 관리자 API 무인증 노출, (2) 키·식별자 커밋, (3) 프롬프트 인젝션으로 외부 전송을 일으키는 도구 호출.

## 비밀 관리 (Secrets)

- 키·토큰은 `.env`(저장소 밖) · 비밀 금고에만 둔다. `.env.example` 은 이름만 있는 자리표시자이며 `.gitignore` 가 `.env`·`.env.local`·`config.json`·`*.log` 를 막는다.
- 코드·문서·테스트·이슈에 실제 키를 적지 않는다. 테스트는 `DISCORD_TOKEN=test` · `ANTHROPIC_API_KEY=test` 같은 더미 값으로만 돈다.
- `data/.keystore` 의 키는 AES-256-GCM(scrypt, salt 16B, iv 12B, auth tag)으로 암호화한다.
- 비밀을 출력·로그에 남기지 않는다. 커밋 전 `lint` RS-10 와 비밀 패턴 grep 으로 확인한다.
- 공개 저장소에 실행 로그(`logs/`)를 넣지 않는다.

## 취약점 신고 (Reporting)

- 이 저장소의 GitHub **Private vulnerability reporting**(Security 탭 → Report a vulnerability)으로 신고한다. 공개 이슈에 민감 정보를 적지 않는다.
- 접수 후 **3영업일 안에 회신**, 확인되면 **7일 안에 수정 또는 수정 계획**을 남긴다.
- 이미 커밋된 키는 회수(재발급)가 먼저다 — 저장소에서 지우는 것만으로 끝내지 않는다.
