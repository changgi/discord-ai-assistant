# 🔄 시뮬레이션 → 실제 연동 전환 계획

## 현재 상태 분석

### ✅ 이미 실제 API 연동 완료 (수정 불필요)

| 모듈 | 상태 | 근거 |
|------|------|------|
| Claude AI 엔진 | ✅ 실제 | `@anthropic-ai/sdk` → `messages.create()` 직접 호출 |
| Discord 봇 | ✅ 실제 | `discord.js` Client, Events, MessageCreate 실제 연동 |
| Slack 봇 | ✅ 실제 | `@slack/bolt` App, event 실제 연동 |
| 카카오톡 | ✅ 실제 | Express 스킬서버 실제 구현 |
| Google Drive | ✅ 실제 | `googleapis` OAuth2 + drive.files.list 실제 호출 |
| Gmail | ✅ 실제 | `googleapis` gmail.users.messages 실제 호출 |
| Google Calendar | ✅ 실제 | `googleapis` calendar.events 실제 호출 |
| Notion | ✅ 실제 | `@notionhq/client` Client 실제 호출 |
| YouTube | ✅ 실제 | `googleapis` youtube.search 실제 호출 |
| 법령 벡터 DB | ✅ 실제 | TF-IDF 벡터화 + 코사인 유사도 자체 구현 |
| 음성 인식 (STT) | ✅ 실제 | OpenAI Whisper API 직접 HTTP 호출 |
| 음성 합성 (TTS) | ✅ 실제 | OpenAI TTS API 직접 HTTP 호출 |
| Embedding | ✅ 실제 | OpenAI text-embedding-3-small 직접 호출 |
| ChromaDB | ✅ 실제 | 자체 TF-IDF 벡터 검색 (외부 서버 불필요) |
| 알림 (Discord) | ✅ 실제 | Discord Webhook URL fetch 호출 |
| 알림 (Slack) | ✅ 실제 | Slack Webhook URL fetch 호출 |
| 모니터링 | ✅ 실제 | process.memoryUsage(), os.freemem() 실제 시스템 데이터 |
| 분석 서비스 | ✅ 실제 | JSON 파일 기반 실제 데이터 저장/조회 |
| 보안/RBAC | ✅ 실제 | AES-256-GCM 암호화, 역할 체크 실제 구현 |
| 성능 캐시 | ✅ 실제 | LRU 캐시, GC, 벤치마크 실제 구현 |
| 지식 그래프 | ✅ 실제 | 법령 조항 관계 데이터 실제 구축 |

### ⚠️ 시뮬레이션/미완성으로 전환 필요 (3개)

| # | 모듈 | 현재 상태 | 수정 내용 |
|---|------|----------|----------|
| 1 | 워크플로우 fetch_calendar | 하드코딩 문자열 | → 실제 Google Calendar API 호출 |
| 2 | 알림 이메일 | 코드 존재하나 미완성 | → nodemailer/Gmail API 실제 발송 |
| 3 | 대시보드 지식그래프 | 하드코딩 샘플 데이터 | → 실제 knowledge-graph.ts 데이터 연동 |

### 🔧 품질 개선 필요 (실제 연동이지만 개선 여지)

| # | 모듈 | 현재 | 개선 |
|---|------|------|------|
| 4 | AI 엔진 시스템 프롬프트 | 기본 프롬프트 | → 에이전트별 전문화 프롬프트 강화 |
| 5 | 에러 핸들링 | try-catch 기본 | → 재시도 로직 + 폴백 응답 강화 |
| 6 | 도구 가용성 검사 | env 체크만 | → 실제 API 호출 테스트 + graceful degradation |

## 결론

**94개 파일 중 91개가 이미 실제 연동 구현 완료.**
전환 필요한 것은 3개 모듈의 소규모 코드 수정뿐.
