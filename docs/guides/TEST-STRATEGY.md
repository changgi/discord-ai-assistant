# 테스트 전략 문서

## 1. 테스트 피라미드

```
         /  E2E 시나리오  \        ← 10% (실무 업무 플로우)
        / 통합 테스트       \      ← 30% (서비스 간 연동)
       / 단위 테스트          \    ← 60% (개별 함수)
      ─────────────────────────
```

## 2. 4계층 테스트 구조

### 2.1 Layer 1: 단위 테스트 (Unit)

| 파일 | 대상 서비스 | 케이스 수 |
|------|-----------|----------|
| `law-db.test.ts` | 법령 DB 파싱/검색 | 15 |
| `cache.test.ts` | 스마트 캐시 | 8 |
| `transfer.test.ts` | 이관 계산기 | 12 |
| `checklist.test.ts` | 체크리스트 | 6 |
| `quiz.test.ts` | 퀴즈 엔진 v2 | 10 |
| `alert.test.ts` | 알림 엔진 | 8 |
| `glossary.test.ts` | 용어사전 | 6 |
| `curriculum.test.ts` | 커리큘럼 | 6 |

### 2.2 Layer 2: 통합 테스트 (Integration)

| 파일 | 연동 범위 | 케이스 수 |
|------|----------|----------|
| `services-extended.test.ts` | 비용 최적화 ↔ 캐시 ↔ 법령검색 | 20 |
| `agent-routing.test.ts` | 에이전트 라우팅 ↔ 프롬프트 | 10 |
| `mcp-tools.test.ts` | MCP 핸들러 ↔ 서비스 | 33 |

### 2.3 Layer 3: E2E 시나리오 (Scenario)

| 파일 | 시나리오 | 케이스 수 |
|------|---------|----------|
| `scenarios.test.ts` | 이관 계산 플로우 | 7 |
| | 체크리스트 생성 플로우 | 4 |
| | 퀴즈 출제→채점 플로우 | 6 |
| | 교육생 등록→수료 플로우 | 4 |

### 2.4 Layer 4: 기능 검증 (Feature)

| 파일 | 버전 | 케이스 수 |
|------|------|----------|
| `features.test.ts` | v4.x 기능 | 30+ |
| `v53-features.test.ts` | v5.3 기능 | 22 |

## 3. 테스트 작성 규칙

### 3.1 명명 규칙
```typescript
describe("서비스명", () => {
  it("한글로_기능_설명", async () => { });
});
// 예: describe("이관계산기") → it("2018년_5년보존_정상계산")
```

### 3.2 AAA 패턴
```typescript
it("정상 케이스", async () => {
  // Arrange (준비)
  const year = 2018;
  const period = "5년";
  
  // Act (실행)
  const { calculateTransfer } = await import("../src/services/transfer-calculator");
  const result = calculateTransfer(year, period);
  
  // Assert (검증)
  expect(result.status).toBe("이관기한경과");
  expect(result.deadline).toContain("2025");
});
```

### 3.3 경계값 테스트 필수
```typescript
// 최소값, 최대값, 경계값 테스트
it("보존기간_1년_최소", () => { calculateTransfer(2024, "1년"); });
it("보존기간_영구_무한", () => { calculateTransfer(2020, "영구"); });
it("생산연도_미래", () => { calculateTransfer(2030, "5년"); }); // 에러 케이스
```

## 4. 실행 및 CI

```bash
# 로컬 실행
npm test                          # 전체
npx vitest run tests/특정.test.ts  # 특정 파일

# CI (GitHub Actions)
- push/PR → npm test → 전체 통과 필수
- 실패 시 머지 차단
```

## 5. 커버리지 목표

| 서비스 | 현재 | 목표 |
|--------|------|------|
| 법령 검색 | 85% | 90% |
| 비용 최적화 | 75% | 85% |
| 퀴즈 엔진 | 90% | 95% |
| 이관 계산 | 95% | 95% |
| 전체 | ~80% | 85% |

## 6. 현재 수치
- **23파일 / 401케이스 / 100% 통과**
