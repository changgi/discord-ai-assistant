# 보안 아키텍처 설계서

## 1. 보안 계층

```
L1. 네트워크 보안  — nginx HTTPS, CORS, 방화벽
L2. 인증/인가     — RBAC 4등급, API 키 관리
L3. 입력 검증     — XSS 방지, 제어문자 제거, 크기 제한
L4. 데이터 보호   — AES-256-GCM 암호화, 환경변수 분리
L5. 감사/모니터링 — JSONL 감사 로그, Prometheus 메트릭
L6. 가용성        — Graceful Shutdown, 자동 백업, 헬스체크
```

## 2. API 키 암호화 (AES-256-GCM)

### 2.1 구현 (src/security/encryption.ts)
```typescript
// 암호화 플로우
password → scrypt(salt, N=16384, r=8, p=1) → 256bit key
plaintext + key → AES-256-GCM(iv=12bytes) → { encrypted, iv, salt, tag }

// 저장 형식
"$scrypt$N=16384$salt_hex$iv_hex$encrypted_hex$tag_hex"
```

### 2.2 핵심 규칙
- 모든 API 키는 `.env` 파일에서만 참조 (코드 내 하드코딩 금지)
- `.env`는 `.gitignore`에 포함
- 런타임 시 `process.env`에서 직접 읽기

## 3. RBAC 4등급 접근 제어

| 등급 | 역할 | 권한 |
|------|------|------|
| 0 | Admin | 전체 기능, 설정 변경, 사용자 관리 |
| 1 | Instructor | 교육 관리, 퀴즈 출제, 학생 관리 |
| 2 | Student | 법령 검색, 퀴즈 풀기, 기본 질의 |
| 3 | Guest | 읽기 전용, 제한된 검색 |

### 3.1 구현 (src/security/rbac.ts)
```typescript
interface Permission { resource: string; actions: string[]; }
const ROLE_PERMISSIONS: Record<number, Permission[]> = {
  0: [{ resource: "*", actions: ["*"] }],
  1: [{ resource: "education", actions: ["read","write"] }, ...],
  2: [{ resource: "law", actions: ["read"] }, { resource: "quiz", actions: ["read"] }],
  3: [{ resource: "law", actions: ["read"] }],
};

function checkPermission(role: number, resource: string, action: string): boolean;
```

## 4. Rate Limiting

| 역할 | 제한 | 윈도우 |
|------|------|--------|
| Admin | 100 req/min | 60초 |
| Instructor | 50 req/min | 60초 |
| Student | 20 req/min | 60초 |
| Guest | 10 req/min | 60초 |

### 4.1 구현 (src/security/rate-limiter.ts)
```typescript
// 슬라이딩 윈도우 방식
interface RateLimitEntry { timestamps: number[]; }
const store: Map<string, RateLimitEntry>;

function checkRateLimit(userId: string, role: number): boolean {
  // 윈도우 내 요청 수 체크 → 초과 시 429 반환
}
```

## 5. 입력값 검증

```typescript
function sanitizeInput(input: string): string {
  return input
    .replace(/[\x00-\x1F\x7F]/g, "")  // 제어문자 제거
    .replace(/<[^>]*>/g, "")            // HTML 태그 제거
    .slice(0, 4096);                     // 4KB 제한
}
```

## 6. 감사 로그

```typescript
// data/audit-log-YYYY-MM-DD.jsonl
interface AuditEntry {
  timestamp: string;
  userId: string;
  action: string;       // "query", "tool_call", "admin_action"
  resource: string;
  detail: string;
  ip?: string;
  duration?: number;
}
```

## 7. 보안 점검 체크리스트 (KISA 기준)

| # | 항목 | 구현 파일 | 상태 |
|---|------|----------|------|
| 1 | API 키 암호화 | security/encryption.ts | ✅ |
| 2 | RBAC 접근제어 | security/rbac.ts | ✅ |
| 3 | Rate Limiting | security/rate-limiter.ts | ✅ |
| 4 | 입력값 검증 | security/input-validator.ts | ✅ |
| 5 | 감사 로그 | security/audit-logger.ts | ✅ |
| 6 | 하드코딩 시크릿 | CI grep 검사 | ✅ 0건 |
| 7 | 경로 순회 | 정적 분석 | ✅ 0건 |
| 8 | Graceful Shutdown | utils/error-handler.ts | ✅ |
| 9 | 로그 로테이션 | utils/logger.ts | ✅ 14일 |
| 10 | HTTPS | nginx SSL 설정 | 🟡 권장 |
