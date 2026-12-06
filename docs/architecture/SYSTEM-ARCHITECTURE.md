# 시스템 아키텍처 설계서

> 기록이 AI 비서 v5.4 — 이 문서만으로 동일 시스템을 재구현할 수 있습니다.

## 1. 시스템 개요

### 1.1 목적
국가기록원 기록관리교육센터의 업무를 AI로 자동화하는 통합 비서 시스템

### 1.2 핵심 요구사항
- 공공기록물관리법 등 4개 법률 79개 조항 기반 법령 해석
- Discord/카카오톡/웹/MCP 4개 채널 동시 지원
- API 비용 55%+ 절감 (로컬 처리 우선)
- 프로덕션 수준 보안 (KISA 기준 10개 항목)

## 2. 5계층 아키텍처

```
┌───────────────────────────────────────────────────┐
│  L1. 채널 레이어 (Channel Layer)                    │
│  Discord Bot · 카카오톡 스킬서버 · 웹 대시보드 · MCP  │
├───────────────────────────────────────────────────┤
│  L2. AI 엔진 레이어 (AI Engine Layer)               │
│  에이전트 라우터 · 비용 최적화 · 프롬프트 관리         │
├───────────────────────────────────────────────────┤
│  L3. 도구 레이어 (Tool Layer)                       │
│  법령검색 · 이관계산 · 체크리스트 · 퀴즈 · 알림 · 용어 │
├───────────────────────────────────────────────────┤
│  L4. 데이터 레이어 (Data Layer)                     │
│  법령DB · FAQ캐시 · ChromaDB · 교육생DB · 퀴즈DB     │
├───────────────────────────────────────────────────┤
│  L5. 인프라 레이어 (Infra Layer)                    │
│  Docker · nginx · Prometheus · 백업 · CI/CD         │
└───────────────────────────────────────────────────┘
```

### 2.1 L1. 채널 레이어

| 채널 | 기술 | 파일 | 포트 |
|------|------|------|------|
| Discord | discord.js v14 | `src/bot.ts`, `src/slash-commands.ts` | WebSocket |
| 카카오톡 | Express.js | `src/kakao-server.ts` | 5000 |
| 웹 대시보드 | Express.js + SSE | `src/dashboard/server.ts` | 3000 |
| MCP | @modelcontextprotocol/sdk | `mcp-server/index.ts` | stdio |

**구현 핵심**:
- 모든 채널은 공통 AI 엔진(`src/ai-engine.ts`)의 `processMessage(userMessage)` 호출
- 채널별 응답 포맷만 다름 (Discord: Embed, 카카오: SimpleText, 웹: JSON, MCP: TextContent)

### 2.2 L2. AI 엔진 레이어

```
사용자 메시지
    │
    ▼
[에이전트 라우터] ─── 키워드 기반 5개 에이전트 분류
    │                  education/legal/document/media/general
    ▼
[비용 최적화 라우터] ─── 3단계 비용 분류
    │
    ├─ Level 0 (로컬, $0): 조항 조회, 캐시 히트, 이관 계산, 체크리스트
    ├─ Level 1 (Haiku, $0.25/M): 인사말, 단순 질문
    └─ Level 2 (Sonnet, $3/M): 복합 분석, 법률 해석
    │
    ▼
[프롬프트 조합] ─── 에이전트 프롬프트 + 다국어 감지 + 법령 컨텍스트
    │
    ▼
[Claude API 호출] 또는 [로컬 응답 반환]
    │
    ▼
[응답 캐싱] ─── 스마트 캐시에 저장 (자카드 유사도 75%)
```

**파일 구조**:
```
src/ai-engine.ts           # 메인 엔진 (processMessage)
src/agents/coordinator.ts  # 에이전트 라우터 (routeToAgent)
src/services/cost-optimizer.ts  # 비용 최적화 (routeQuery)
src/services/smart-cache.ts     # 스마트 캐시 (lookupCache/cacheResponse)
src/services/agent-prompts.ts   # 에이전트별 시스템프롬프트
```

### 2.3 L3. 도구 레이어

| 도구 | 파일 | 입력 | 출력 |
|------|------|------|------|
| 법령 검색 | `law-vector-db.ts` | 자연어 질문 | 관련 조항 목록 |
| 이관 계산 | `transfer-calculator.ts` | 생산연도, 보존기간 | 이관시기, 상태 |
| 체크리스트 | `checklist-service.ts` | 월/분기 | 업무 목록 |
| 퀴즈 | `quiz-engine-v2.ts` | 난이도, 카테고리 | 문제+해설 |
| 알림 | `alert-engine.ts` | 모니터링 기록물 | D-day 알림 |
| 용어사전 | `glossary-service.ts` | 검색어 | 한/영/일 용어 |
| 커리큘럼 | `curriculum-service.ts` | 레벨 | 학습 경로 |
| 주간리포트 | `weekly-report.ts` | - | 자동 리포트 |
| 월간리포트 | `monthly-report.ts` | 연/월 | 종합 리포트 |
| 벤치마크 | `benchmark-v2.ts` | - | 6개 지표 점수 |

### 2.4 L4. 데이터 레이어

| 데이터 | 파일 | 형식 | 크기 |
|--------|------|------|------|
| 법령 DB | `data/law-db.json` | JSON | 68조항 |
| 관련 법령 | `data/related-laws.json` | JSON | 11조항 |
| 확장 DB | `data/law-db-extended.json` | JSON | 79조항+교차참조 |
| FAQ 캐시 | `data/response-cache.json` | JSON | 61개 시드 |
| FAQ 시드 | `data/faq-seed.json` | JSON | 50개 질문 |
| 토큰 사용량 | `data/token-usage.json` | JSON | 모델별 통계 |
| 교육생 | `data/students.json` | JSON | 수강/출석/성적 |
| 알림 이력 | `data/alerts-history.json` | JSON | 최근 100개 |
| 모니터링 | `data/monitored-records.json` | JSON | 감시 대상 |
| 법령 버전 | `data/law-versions.json` | JSON | 5개 법률 |

### 2.5 L5. 인프라 레이어

```yaml
# docker-compose.prod.yml
services:
  app:       # Node.js 메인 앱 (3000, 5000)
  nginx:     # 리버스 프록시 (80, 443)
  backup:    # 일일 자동 백업 (7일 보관)
```

## 3. 디렉토리 구조

```
archives-ai-secretary/
├── src/
│   ├── ai-engine.ts            # AI 엔진 (핵심)
│   ├── bot.ts                  # Discord 봇
│   ├── slash-commands.ts       # 슬래시 명령어 13개
│   ├── kakao-server.ts         # 카카오톡 스킬서버
│   ├── agents/
│   │   └── coordinator.ts      # 에이전트 라우터
│   ├── services/               # 55개 서비스 모듈
│   │   ├── smart-cache.ts
│   │   ├── cost-optimizer.ts
│   │   ├── transfer-calculator.ts
│   │   ├── checklist-service.ts
│   │   ├── quiz-engine-v2.ts
│   │   ├── alert-engine.ts
│   │   ├── glossary-service.ts
│   │   ├── curriculum-service.ts
│   │   └── ... (55개)
│   ├── dashboard/
│   │   ├── server.ts           # 대시보드 서버
│   │   ├── dashboard-v2.ts     # UI 생성
│   │   └── dashboard-v3-api.ts # REST API
│   ├── security/
│   │   ├── encryption.ts       # AES-256-GCM
│   │   ├── rbac.ts             # 4등급 접근제어
│   │   └── rate-limiter.ts     # 요청 제한
│   └── utils/
│       ├── logger.ts           # 로깅
│       └── error-handler.ts    # 에러 핸들링
├── mcp-server/
│   └── index.ts                # MCP 서버 (33도구)
├── data/                       # 데이터 파일
├── scripts/                    # 빌드/시드 스크립트
├── tests/                      # 23개 테스트 파일
├── docs/                       # 기획·설계 문서
├── nginx/                      # nginx 설정
├── .github/workflows/          # CI/CD
├── docker-compose.prod.yml
├── setup.sh                    # 원클릭 설치
└── package.json
```

## 4. 기술 스택

| 분류 | 기술 | 버전 |
|------|------|------|
| 런타임 | Node.js | 18+ |
| 언어 | TypeScript | 5.0+ |
| AI | Claude API (Anthropic) | claude-sonnet-4-20250514 / haiku |
| 봇 | discord.js | 14.x |
| 서버 | Express.js | 4.x |
| 벡터DB | ChromaDB (임베딩) | - |
| 테스트 | Vitest | 1.x |
| 패키지 | npm | - |
| 컨테이너 | Docker + docker-compose | - |
| 프록시 | nginx | alpine |
| CI/CD | GitHub Actions | - |

## 5. 환경 변수

```env
# 필수
ANTHROPIC_API_KEY=sk-ant-...       # Claude API
DISCORD_TOKEN=...                   # Discord 봇 토큰

# 선택
NOTION_TOKEN=...                    # Notion API
GOOGLE_CLIENT_ID=...                # Google OAuth
GOOGLE_CLIENT_SECRET=...
YOUTUBE_API_KEY=...
LAW_API_KEY=...                     # 법제처 OpenAPI

# 시스템
NODE_ENV=production|development
DASHBOARD_PORT=3000
KAKAO_PORT=5000
```

## 6. 메시지 처리 플로우 (시퀀스)

```
User → Channel → ai-engine.processMessage()
  1. routeToAgent(message) → agentType (education/legal/...)
  2. buildAgentPrompt(agentType) → systemPrompt
  3. routeQuery(message) → { level, model, localResponse? }
  4. if level === 0: return localResponse (API 호출 없음)
  5. if level === 1: call Claude Haiku
  6. if level === 2: call Claude Sonnet
  7. cacheResponse(message, response)
  8. return response → Channel → User
```

## 7. 재구현 순서 (권장)

1. **Phase 1 (핵심)**: 법령 DB 파싱 → TF-IDF 검색 → CLI 인터페이스
2. **Phase 2 (채널)**: Discord 봇 → MCP 서버 → 카카오톡 → 대시보드
3. **Phase 3 (도구)**: 이관 계산기 → 체크리스트 → 퀴즈 → 알림
4. **Phase 4 (최적화)**: 스마트 캐시 → 비용 라우터 → FAQ 시드
5. **Phase 5 (품질)**: 보안 → 테스트 → Docker → CI/CD → 문서화
