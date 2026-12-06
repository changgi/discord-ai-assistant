# 비용 최적화 명세서

## 1. 개요
전체 API 호출의 55%를 로컬에서 처리하여 Claude API 비용을 74% 절감하는 3단계 라우팅

## 2. 3단계 라우팅

```
사용자 질문 → [Level 0 판정] → 매칭? → 로컬 응답 ($0)
                  │ No
                  ▼
              [Level 1 판정] → 매칭? → Haiku ($0.25/1M)
                  │ No
                  ▼
              [Level 2] → Sonnet ($3/1M)
```

## 3. Level 0 — 로컬 처리 ($0)

| 조건 | 패턴 | 서비스 | 예시 |
|------|------|--------|------|
| 조항 요청 | `/제\d+조/` | law-vector-db.getArticle() | "제26조" |
| 카테고리 | `/이관\|폐기\|보존기간/` + 짧은 문장 | law-vector-db.getByCategory() | "이관 관련 조항" |
| 캐시 히트 | 자카드 유사도 ≥ 0.75 | smart-cache.lookup() | 이전에 답변한 유사 질문 |
| 퀴즈 | `/퀴즈\|문제/` | quiz-engine-v2 | "중급 퀴즈 5문제" |
| 체크리스트 | `/체크리스트\|할\s?일/` | checklist-service | "이번 달 할 일" |
| 이관 계산 | `/\d{4}년.*보존/` | transfer-calculator | "2018년 5년 보존" |
| 용어 정의 | `/뜻\|정의/` + 용어사전 매칭 | glossary-service | "편철의 뜻" |
| 시스템 상태 | `/상태\|health/` | healthCheck() | "시스템 상태" |

## 4. Level 1 — Haiku ($0.25/1M)
- 50자 미만 + "비교/분석/해석" 키워드 없음
- 예: "안녕하세요", "이관이 뭐야?", "고마워"

## 5. Level 2 — Sonnet ($3/1M)
- Level 0, 1 모두 미매칭
- 100자+ 복합 질문, "비교/분석/해석" 키워드

## 6. 판단 순서 (구현 로직)
```typescript
function routeQuery(message: string): RouteResult {
  // 1. 조항 직접 매칭 → Level 0
  const articleMatch = message.match(/제(\d+)조/);
  if (articleMatch) { const art = lawDB.getArticle(...); if(art) return {level:0, response: formatArticle(art)}; }
  // 2. 캐시 히트 → Level 0
  const cached = smartCache.lookup(message);
  if (cached) return { level: 0, response: cached.response };
  // 3. 퀴즈/체크리스트/이관계산/용어 → Level 0
  if (/퀴즈|문제/.test(message)) return { level: 0, response: quizEngine.generate(...) };
  if (/체크리스트|할\s?일/.test(message)) return { level: 0, response: checklist.getMonthly() };
  if (/\d{4}.*보존/.test(message)) return { level: 0, response: transferCalc.calculate(...) };
  // 4. 단순 질문 → Level 1 (Haiku)
  if (message.length < 50 && !/비교|분석|해석/.test(message)) return { level: 1, model: "haiku" };
  // 5. 그 외 → Level 2 (Sonnet)
  return { level: 2, model: "sonnet" };
}
```

## 7. 스마트 캐시 알고리즘
- **정규화**: 종결어미 제거 ("해줘","알려줘") → 공백 정규화
- **유사도**: 자카드 유사도 (단어 집합 교집합/합집합) ≥ 0.75
- **용량**: 최대 500개, LRU 교체
- **시드**: 61개 FAQ 프리로드 (첫날부터 히트율 30%+)

## 8. 비용 시뮬레이션 (월 1,000건)

| 항목 | 최적화 전 | 최적화 후 | 절감 |
|------|----------|----------|------|
| Level 0 | 0건 | 550건 | -$11 |
| Level 1 | 0건 | 200건 | - |
| Level 2 | 1,000건 | 250건 | -$15 |
| **총 비용** | **~$20** | **~$5.20** | **~74%** |

## 9. 구현 파일
| 파일 | 역할 |
|------|------|
| `src/services/cost-optimizer.ts` | 3단계 라우팅 |
| `src/services/smart-cache.ts` | 캐시 (자카드 유사도) |
| `data/faq-seed.json` | 50개 FAQ |
| `data/response-cache.json` | 캐시 저장소 |
| `data/token-usage.json` | 토큰 추적 |
