# 법령 DB 명세서

## 1. 개요
4개 법률 79개 조항 + 교차참조 11개를 TF-IDF 벡터 검색으로 제공

## 2. 법률 구성

| 법률 | 조항수 | 주요 카테고리 |
|------|--------|-------------|
| 공공기록물법 (법률) | 38 | 생산/분류/이관/폐기/공개/비밀/전자기록 |
| 시행령 | 22 | 보존기간/편철/이관절차/폐기절차 |
| 시행규칙 | 4 | 서식/기준 |
| 지침 | 4 | 실무 절차 |
| 전자정부법 | 4 | 전자문서/행정정보 |
| 정보공개법 | 4 | 비공개사유/청구절차 |
| 개인정보보호법 | 3 | 처리제한/파기의무 |
| **합계** | **79** | |

## 3. 데이터 스키마

```typescript
interface LawArticle {
  source: string;         // "법률" | "시행령" | "전자정부법" 등
  article: string;        // "제26조"
  title?: string;         // "보존기간의 종류"
  content: string;        // 조항 전문 (200~500자)
  category: string;       // "이관" | "보존기간" | "폐기" | "공개" | ...
  keywords: string[];     // TF-IDF 색인용
  relatedArticles?: string[];
}

interface CrossReference {
  from: string;           // "공공기록물법 제19조"
  to: string;             // "전자정부법 제29조"
  type: "참조" | "상위규정" | "보충규정" | "관련";
  description: string;
}
```

## 4. TF-IDF 벡터 검색

### 4.1 인덱스 빌드 절차
1. 79조항 content+keywords 토큰화 (공백 기반)
2. TF: 조항 내 단어 빈도 / 총 단어 수
3. IDF: log(79 / 해당 단어 포함 조항 수)
4. TF-IDF 벡터: TF × IDF

### 4.2 검색
```typescript
function search(query: string, limit = 5): SearchResult[] {
  const qv = computeTFIDF(tokenize(query), idfMap);
  return articles
    .map(a => ({ article: a, score: cosineSimilarity(qv, a.vector) }))
    .sort((a,b) => b.score - a.score)
    .slice(0, limit);
}
```

### 4.3 성능: 79조항 전체 검색 < 50ms

## 5. 교차참조 11개
- 법 제19조(이관) → 시행령 제33조(이관절차)
- 법 제27조(폐기) → 시행령 제43조(폐기절차)
- 법 제35조(비공개) → 정보공개법 제9조(비공개사유)
- 법 제7조(전자기록) → 전자정부법 제29조(전자문서)
- 법 제18조(개인정보) → 개인정보보호법 제21조(파기)
- (+ 6개 추가 매핑)

## 6. 빌드 스크립트

| 스크립트 | 출력 |
|---------|------|
| `scripts/build-full-law-db.ts` | `data/law-db.json` (68조항) |
| `scripts/build-extended-law-db.ts` | `data/law-db-extended.json` (79조항+교차참조) |

## 7. 구현 파일
- `src/services/law-vector-db.ts` — TF-IDF 엔진
- `src/services/law-change-detector.ts` — 법령 변경 감지
- `data/law-db.json`, `data/law-db-extended.json`, `data/related-laws.json`
