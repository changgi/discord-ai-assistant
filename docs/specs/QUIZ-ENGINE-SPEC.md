# 퀴즈 엔진 v2 명세서

## 1. 개요
64문제 문제은행 기반 퀴즈 출제/채점/해설/오답노트 시스템

## 2. 문제 구조

```typescript
interface QuizQuestion {
  id: string;              // "Q001"~"Q064"
  category: "이관"|"보존기간"|"폐기"|"생산"|"공개"|"시스템"|"관련법령";
  difficulty: "초급"|"중급"|"고급";
  question: string;        // 문제 텍스트
  options: string[];       // 4지선다 (4개)
  answer: number;          // 정답 인덱스 (0-based)
  explanation: string;     // 해설
  legalBasis: string;      // "시행령 제26조"
}
```

## 3. 문제 분포 (64문제)

| 난이도 | 이관 | 보존 | 폐기 | 생산 | 공개 | 시스템 | 관련법 | 계 |
|--------|------|------|------|------|------|--------|--------|-----|
| 초급 | 4 | 4 | 3 | 3 | 3 | 2 | 1 | 20 |
| 중급 | 4 | 4 | 3 | 3 | 3 | 3 | 2 | 22 |
| 고급 | 4 | 4 | 3 | 3 | 3 | 3 | 2 | 22 |
| **계** | **12** | **12** | **9** | **9** | **9** | **8** | **5** | **64** |

## 4. API

### 4.1 출제
```typescript
function generateQuiz(params: {
  difficulty?: "초급"|"중급"|"고급";  // 미지정시 전체
  category?: string;                  // 미지정시 전체
  count?: number;                     // 기본 5
  excludeIds?: string[];              // 중복 방지
}): QuizQuestion[]
```
- 조건에 맞는 문제 필터 → Fisher-Yates 셔플 → count개 추출
- excludeIds로 이전에 풀었던 문제 제외 가능

### 4.2 채점
```typescript
function gradeAnswer(questionId: string, selected: number): {
  correct: boolean;
  explanation: string;
  legalBasis: string;
  correctAnswer: number;
  correctOption: string;
}
```

### 4.3 오답노트
```typescript
function generateWrongNotes(wrongIds: string[]): string
// 틀린 문제들의 정답+해설+법적근거를 정리한 학습 노트
```

### 4.4 통계
```typescript
function getQuizStats(): {
  total: number;           // 64
  byCategory: Record<string, number>;
  byDifficulty: Record<string, number>;
}
```

## 5. 포맷팅
```
🟢 Q001 [초급/이관]
공공기록물법상 처리과에서 기록관으로의 이관 기한은?
  ① 1년    ② 2년    ③ 3년    ④ 5년
```
난이도 아이콘: 초급 🟢, 중급 🟡, 고급 🔴

## 6. Discord 연동
- `/퀴즈 난이도:중급 카테고리:이관 문제수:5`
- Embed로 문제 표시, 정답 입력 시 채점 + 해설 표시

## 7. 구현 파일
- `src/services/quiz-engine-v2.ts` — 전체 로직 + 64문제 데이터
- MCP: `quiz_generate`, `quiz_grade`
- 슬래시: `/퀴즈`
