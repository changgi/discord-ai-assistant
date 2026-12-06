# AI 엔진 상세 설계서

## 1. 메시지 처리 파이프라인

```
입력: userMessage (string)
  │
  ├─① 에이전트 라우팅 (routeToAgent)
  │   키워드 매칭으로 5개 에이전트 중 선택
  │
  ├─② 에이전트 프롬프트 조합 (buildAgentPrompt)
  │   역할 + 전문성 + 스타일 + 도구가이드 + 제한사항
  │
  ├─③ 비용 최적화 라우팅 (routeQuery)
  │   Level 0/1/2 결정 + 로컬 응답 가능 여부 판단
  │
  ├─④ 다국어 감지 (detectLanguage)
  │   ko/en/ja/zh 감지 → 응답 언어 지시 추가
  │
  ├─⑤ API 호출 또는 로컬 응답
  │   Level 0: 즉시 반환 | Level 1: Haiku | Level 2: Sonnet
  │
  ├─⑥ 응답 캐싱 (cacheResponse)
  │   정규화 후 스마트 캐시에 저장
  │
  └─⑦ 통계 기록 (trackUsage)
      모델별 토큰/호출 수 기록

출력: response (string)
```

## 2. 에이전트 라우팅 규칙

### 2.1 키워드 매핑 테이블

| 에이전트 | 키워드 | 우선순위 |
|---------|--------|---------|
| education | 교육, 일정, 수업, 과정, 수강, 커리큘럼, 학습, 시험 | 1 |
| legal | 법, 조, 항, 시행령, 규칙, 이관, 폐기, 보존기간, 비공개 | 2 |
| document | 문서, 파일, 드라이브, 메일, 노션, 검색, 찾아 | 3 |
| media | 영상, 유튜브, 촬영, 편집, 음성, STT | 4 |
| general | (위 어디에도 해당 안 됨) | 5 |

### 2.2 구현 로직
```typescript
function routeToAgent(message: string): AgentType {
  const m = message.toLowerCase();
  if (/교육|일정|수업|과정|수강|커리큘럼/.test(m)) return "education";
  if (/법|조항|시행령|이관|폐기|보존기간|비공개|공개/.test(m)) return "legal";
  if (/문서|파일|드라이브|메일|노션/.test(m)) return "document";
  if (/영상|유튜브|촬영|음성/.test(m)) return "media";
  return "general";
}
```

## 3. 비용 최적화 라우팅 (핵심)

### 3.1 Level 0 — 로컬 처리 ($0)

| 조건 | 처리 방식 | 예시 |
|------|----------|------|
| 특정 조항 직접 요청 | law-vector-db에서 조회 | "제26조 알려줘" |
| 카테고리 질문 | 카테고리 필터 | "이관 관련 조항" |
| 퀴즈 생성 | quiz-engine-v2 | "퀴즈 5문제" |
| 시스템 상태 | 헬스체크 | "상태 확인" |
| 체크리스트 | checklist-service | "이번 달 할 일" |
| 이관 계산 | transfer-calculator | "2018년 5년 보존 이관" |
| **캐시 히트** | smart-cache | 자카드 유사도 ≥ 0.75 |

### 3.2 Level 1 — Claude Haiku ($0.25/1M)

| 조건 | 예시 |
|------|------|
| 50자 미만 단순 질문 | "이관이 뭐야?" |
| 인사말/감사 | "안녕하세요", "고마워" |
| 용어 정의 요청 | "편철의 뜻" |

### 3.3 Level 2 — Claude Sonnet ($3/1M)

| 조건 | 예시 |
|------|------|
| 100자 이상 복합 질문 | "이관과 폐기의 차이를 법적 근거와 함께 비교 분석해줘" |
| "비교", "분석", "해석" 키워드 | "정보공개법과 개인정보보호법의 충돌 사례" |
| "왜", "어떻게" + 법률 키워드 | "왜 영구보존이 필요한가요?" |

### 3.4 판단 순서
```
1. 조항 직접 요청? → Level 0
2. 카테고리 질문? → Level 0
3. 퀴즈/시스템? → Level 0
4. 체크리스트? → Level 0
5. 이관 계산? → Level 0
6. 캐시 히트? → Level 0
7. 50자 미만 + 단순? → Level 1
8. 그 외 → Level 2
```

## 4. 에이전트별 시스템 프롬프트 구조

```
# 역할
{agent_role}

# 전문 영역
{agent_expertise}

# 응답 스타일
{agent_style}
- 법령 에이전트: 조항 번호 반드시 인용, "~할 수 있습니다" 표현
- 교육 에이전트: 친절하고 단계별 안내, 쉬운 설명 병기
- 문서 에이전트: 실행 지향적, 절차 번호 목록

# 도구 사용 가이드
{tool_guidance}
- 법령: law_search → law_get_article 순서
- 교육: google_calendar_search 우선
- 문서: drive_search + notion_search 병행

# 응답 예시
{examples}

# 제한사항
{restrictions}
- 법률 의견 제공 불가 (참고용 안내 명시)
- 개인정보 직접 노출 금지

# 공통 규칙
- 한국어 응답, 전문 용어 영어 병기
- 법령 인용 시 법령명+조항번호 필수
- 불확실한 정보는 "확인이 필요합니다" 명시
```

## 5. 스마트 캐시 알고리즘

### 5.1 질문 정규화
```typescript
function normalize(q: string): string {
  return q
    .replace(/[?？!！.。~～]/g, "")
    .replace(/(해줘|알려줘|설명해|보여줘|가르쳐줘|뭐야|인가요|입니까)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
```

### 5.2 자카드 유사도
```typescript
function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(" "));
  const setB = new Set(b.split(" "));
  const intersection = [...setA].filter(x => setB.has(x)).length;
  const union = new Set([...setA, ...setB]).size;
  return intersection / union;  // 0.75 이상이면 히트
}
```

### 5.3 캐시 로테이션
- 최대 500개 엔트리
- 초과 시 hitCount가 가장 낮은 것부터 제거

## 6. Claude API 호출 설정

```typescript
const apiCall = {
  model: selectedModel, // "claude-sonnet-4-20250514" 또는 "claude-haiku-..."
  max_tokens: 2048,
  system: finalPrompt,  // 에이전트 프롬프트 + 다국어
  messages: [{ role: "user", content: userMessage }],
  tools: mcpTools,      // MCP 도구 목록 (선택적)
};
```

**재시도 정책**: 3회, 지수 백오프 (1s → 2s → 4s)
**타임아웃**: 30초
**폴백**: API 장애 시 로컬 캐시로 기본 응답
