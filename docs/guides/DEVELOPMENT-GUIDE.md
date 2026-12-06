# 개발자 가이드

## 1. 개발 환경 설정

```bash
git clone ... && cd archives-ai-secretary
npm install
cp .env.example .env      # API 키 입력
npm test                    # 401 테스트 통과 확인
npm run dev                 # 개발 모드 실행
```

## 2. 코드 컨벤션

### 2.1 파일 네이밍
```
서비스: kebab-case → src/services/transfer-calculator.ts
테스트: 서비스명.test.ts → tests/transfer-calculator.test.ts
데이터: kebab-case.json → data/law-db.json
문서:  UPPER-CASE.md → docs/specs/LAW-DB-SPEC.md
```

### 2.2 TypeScript 규칙
```typescript
// ✅ interface 사용 (type alias 대신)
interface TransferResult {
  productionYear: number;
  status: "보존중" | "이관시급" | "이관기한경과";
}

// ✅ 함수: export + named function
export function calculateTransfer(year: number, period: string): TransferResult { }

// ✅ 로깅: 모듈 태그 사용
const MOD = "Transfer";
logger.info(MOD, "이관 계산 완료");

// ✅ 에러 처리: try-catch + 로깅
try { ... }
catch (err) { logger.error(MOD, `오류: ${err}`); return fallbackValue; }
```

### 2.3 커밋 메시지
```
feat: 이관 알림 엔진 추가
fix: 퀴즈 채점 인덱스 오류 수정
docs: API 레퍼런스 문서 추가
test: 알림 엔진 테스트 14개 추가
refactor: 비용 최적화 라우터 리팩토링
```

## 3. 새 서비스 추가 방법

### 3.1 서비스 파일 생성
```typescript
// src/services/my-new-service.ts
import { logger } from "../utils/logger";

const MOD = "MyNewService";

export function myFunction(param: string): string {
  logger.info(MOD, `처리: ${param}`);
  // 비즈니스 로직
  return result;
}
```

### 3.2 테스트 추가
```typescript
// tests/my-new-service.test.ts
import { describe, it, expect } from "vitest";

describe("MyNewService", () => {
  it("기본 동작", async () => {
    const { myFunction } = await import("../src/services/my-new-service");
    expect(myFunction("input")).toBe("expected");
  });
});
```

### 3.3 MCP 도구 추가
```typescript
// mcp-server/index.ts의 tools 배열에 추가
{ name: "my_tool", description: "...",
  inputSchema: { type: "object", properties: { param: { type: "string" } } } }

// handler의 switch에 case 추가
case "my_tool": {
  const { param } = args;
  const result = myFunction(param);
  return { content: [{ type: "text", text: result }] };
}
```

### 3.4 슬래시 명령어 추가
```typescript
// src/slash-commands.ts의 commands 배열에 추가
new SlashCommandBuilder()
  .setName("내명령")
  .setDescription("설명")
  .addStringOption(opt => opt.setName("파라미터").setRequired(true))

// handler의 switch에 case 추가
case "내명령": { ... }
```

### 3.5 비용 최적화 통합
```typescript
// src/services/cost-optimizer.ts의 routeQuery에 조건 추가
if (/내키워드/.test(message)) {
  return { level: 0, response: myFunction(extractParam(message)) };
}
```

## 4. 테스트

```bash
npm test                  # 전체 테스트
npx vitest run tests/my-new-service.test.ts  # 단일 파일
npx vitest --watch        # 감시 모드
```

### 4.1 테스트 패턴
```typescript
// 서비스 함수 테스트
describe("서비스명", () => {
  it("정상 케이스", async () => { ... });
  it("엣지 케이스", async () => { ... });
  it("에러 케이스", async () => { ... });
});
```

## 5. 빌드 & 배포

```bash
npx tsc --noEmit           # 타입 체크만
npx tsc                     # JS 빌드 (dist/)
npm test                    # 테스트
docker build -t archives-ai . # Docker 이미지
```

## 6. 디버깅

```bash
# 로그 레벨 조절
LOG_LEVEL=debug npm run dev

# 특정 모듈 로그만
DEBUG=Transfer,Quiz npm run dev

# 대시보드 실시간 로그
open http://localhost:3000/dashboard  # 로그 탭
```
