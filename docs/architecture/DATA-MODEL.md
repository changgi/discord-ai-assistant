# 데이터 모델 설계서

## 1. 법령 DB (law-db.json)

### 1.1 조항 스키마
```typescript
interface LawArticle {
  source: "법률" | "시행령" | "시행규칙" | "지침"
       | "전자정부법" | "정보공개법" | "개인정보보호법";
  article: string;        // "제26조", "제33조 제1항"
  title?: string;         // "보존기간의 종류"
  content: string;        // 조항 전문 텍스트
  category: string;       // "이관" | "보존기간" | "폐기" | "공개" | ...
  keywords: string[];     // ["보존기간", "1년", "3년", "영구"]
  relatedArticles?: string[]; // ["전자정부법 제29조"]
}
```

### 1.2 TF-IDF 벡터 인덱스
```typescript
// 빌드 시점에 생성 (scripts/build-full-law-db.ts)
interface VectorIndex {
  vocabulary: string[];           // 전체 단어 목록
  idf: Record<string, number>;   // 역문서빈도
  vectors: Array<{               // 조항별 벡터
    articleId: string;
    vector: number[];             // TF-IDF 가중치
  }>;
}
```

### 1.3 교차참조 관계
```typescript
interface LawRelation {
  from: string;   // "공공기록물법 제26조"
  to: string;     // "정보공개법 제9조"
  type: "참조" | "상위규정" | "보충규정" | "대체규정" | "관련";
  description: string;
}
```

**구현 핵심**: 검색 시 코사인 유사도 기반 랭킹, 상위 5개 결과 반환

## 2. FAQ 캐시 (response-cache.json)

```typescript
interface CacheEntry {
  normalizedQuestion: string;  // 정규화된 질문 (종결어미 제거)
  originalQuestion: string;
  response: string;
  agentType: string;
  hitCount: number;
  createdAt: string;
  lastHitAt: string;
}
```

**정규화 규칙**:
1. 종결어미 제거: "~해줘", "~알려줘", "~인가요" → 제거
2. 의문사 제거: "뭐", "어떻게", "왜"
3. 공백 정규화
4. 유사도 매칭: 자카드 유사도 75% 이상이면 캐시 히트

**시드 데이터**: `data/faq-seed.json` 50개 + `data/related-laws.json` 11개 = 61개 프리로드

## 3. 토큰 사용량 (token-usage.json)

```typescript
interface TokenUsage {
  sonnet: { inputTokens: number; outputTokens: number; calls: number; };
  haiku:  { inputTokens: number; outputTokens: number; calls: number; };
  local:  { calls: number; };
  saved:  { calls: number; estimatedTokens: number; };
  lastReset: string;
}
```

**비용 계산식**:
- Sonnet: (input × $3 + output × $15) / 1,000,000
- Haiku: (input × $0.25 + output × $1.25) / 1,000,000
- 절약: saved.estimatedTokens × $3 / 1,000,000

## 4. 교육생 DB (students.json)

```typescript
interface StudentDB {
  students: Array<{
    id: string;               // "STU-XXXXX"
    name: string;
    organization: string;     // 소속 기관
    courseId: string;
    enrollDate: string;       // ISO date
    attendance: Array<{
      date: string;
      status: "출석" | "지각" | "결석" | "사유결석";
    }>;
    quizScores: Array<{
      date: string;
      score: number;
      total: number;
    }>;
    status: "수강중" | "수료" | "미수료" | "중도포기";
  }>;
  courses: Array<{
    id: string;               // "COURSE-2025-01"
    name: string;
    startDate: string;
    endDate: string;
    totalSessions: number;
    minAttendance: number;    // 최소 출석률 (%)
    minScore: number;         // 최소 평균 점수
  }>;
}
```

**수료 판정**: 출석률 ≥ minAttendance AND 평균성적 ≥ minScore

## 5. 퀴즈 문제 은행

```typescript
interface QuizQuestion {
  id: string;              // "Q001"~"Q064"
  category: "이관" | "보존기간" | "폐기" | "생산" | "공개" | "시스템" | "관련법령";
  difficulty: "초급" | "중급" | "고급";
  question: string;
  options: string[];       // 4지선다
  answer: number;          // 0-indexed 정답
  explanation: string;     // 해설
  legalBasis: string;      // "시행령 제26조"
}
```

**분포**: 초급 12 + 중급 12 + 고급 8 + 기타 카테고리 = 64문제
**출제**: 셔플 후 지정 수만큼 추출, excludeIds로 중복 방지

## 6. 알림 데이터

```typescript
// 모니터링 대상 (monitored-records.json)
interface AlertRecord {
  name: string;
  productionYear: number;
  retentionPeriod: "1년"|"3년"|"5년"|"10년"|"30년"|"준영구"|"영구";
  department?: string;
  responsible?: string;
}

// 알림 이력 (alerts-history.json, 최근 100개)
interface Alert {
  id: string;
  record: AlertRecord;
  level: "info" | "warning" | "urgent" | "overdue";
  daysUntilDeadline: number;
  message: string;
  createdAt: string;
  acknowledged: boolean;
}
```

**알림 트리거**: D-30, D-14, D-7, D-3, D-1, D-day, 경과
**중복 방지**: 같은 날 같은 기록물 같은 threshold에 대해 1회만 발송

## 7. 용어사전

```typescript
interface Term {
  ko: string;           // "기록물"
  en: string;           // "Record"
  ja?: string;          // "記録物"
  category: string;     // 11개 카테고리
  definition: string;
  relatedTerms?: string[];
  legalBasis?: string;
}
```

**카테고리**: 기본, 보존기간, 이관, 폐기, 공개, 전자기록, 시청각, 비밀, 표준, 기관, 기타

## 8. 교육과정 커리큘럼

```typescript
interface Course {
  id: string;            // "C01"~"C10"
  name: string;
  level: "입문" | "기초" | "심화" | "전문";
  duration: string;      // "2일(16시간)"
  target: string;
  topics: string[];
  prerequisites: string[];  // 선수 과목 ID
  objectives: string[];
  assessment: string;
}
```

**학습 경로 추천**: level 입력 → prerequisites 기반 순서 결정
