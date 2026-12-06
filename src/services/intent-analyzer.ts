// src/services/intent-analyzer.ts
// 사용자 의도 분석 — 복합 질문 분해 + 최적 처리 경로 결정

import { logger } from "../utils/logger";

const MOD = "Intent";

type IntentType = "법령조회" | "이관계산" | "체크리스트" | "퀴즈" | "교육" | "문서검색" | "일정" | "인사" | "시스템" | "복합" | "일반질문";

interface Intent {
  type: IntentType;
  confidence: number;    // 0~1
  entities: Record<string, string>;  // 추출된 엔티티
  subIntents?: Intent[]; // 복합 질문의 하위 의도
}

interface IntentPattern {
  type: IntentType;
  keywords: string[];
  patterns: RegExp[];
  entityExtractors?: Array<{ name: string; pattern: RegExp }>;
}

const INTENT_PATTERNS: IntentPattern[] = [
  {
    type: "법령조회",
    keywords: ["법", "조항", "시행령", "시행규칙", "법률", "규정"],
    patterns: [/제\d+조/, /법령.*알려/, /법적.*근거/, /관련.*법/],
    entityExtractors: [
      { name: "article", pattern: /제(\d+)조/ },
      { name: "source", pattern: /(법률|시행령|시행규칙|지침)/ },
    ],
  },
  {
    type: "이관계산",
    keywords: ["이관", "계산", "기한"],
    patterns: [/\d{4}년.*보존/, /이관.*기한/, /이관.*계산/],
    entityExtractors: [
      { name: "year", pattern: /(\d{4})년/ },
      { name: "period", pattern: /(1년|3년|5년|10년|30년|준영구|영구)/ },
    ],
  },
  {
    type: "체크리스트",
    keywords: ["체크리스트", "할 일", "업무", "목록"],
    patterns: [/이번\s*달.*할/, /업무.*체크/, /체크리스트/],
    entityExtractors: [
      { name: "period", pattern: /(월|분기|연간)/ },
    ],
  },
  {
    type: "퀴즈",
    keywords: ["퀴즈", "문제", "시험", "테스트"],
    patterns: [/퀴즈.*풀/, /문제.*내/, /시험.*대비/],
    entityExtractors: [
      { name: "difficulty", pattern: /(초급|중급|고급)/ },
      { name: "count", pattern: /(\d+)\s*문제/ },
    ],
  },
  {
    type: "교육",
    keywords: ["교육", "과정", "수강", "강의", "수업"],
    patterns: [/교육.*일정/, /수강.*신청/, /과정.*안내/],
  },
  {
    type: "문서검색",
    keywords: ["문서", "파일", "회의록", "보고서", "찾아"],
    patterns: [/문서.*찾/, /파일.*검색/, /회의록.*보여/],
  },
  {
    type: "일정",
    keywords: ["일정", "스케줄", "오늘", "내일", "이번 주"],
    patterns: [/일정.*알려/, /오늘.*일정/, /이번.*주/],
  },
  {
    type: "인사",
    keywords: ["안녕", "반가워", "고마워", "감사"],
    patterns: [/^안녕/, /^반가/, /^고마/, /^감사/],
  },
  {
    type: "시스템",
    keywords: ["상태", "헬스", "벤치마크", "비용", "통계"],
    patterns: [/시스템.*상태/, /벤치마크/, /비용.*현황/],
  },
];

// 의도 분석
export function analyzeIntent(message: string): Intent {
  const msg = message.toLowerCase().trim();
  const scores: Array<{ type: IntentType; score: number; entities: Record<string, string> }> = [];

  for (const pattern of INTENT_PATTERNS) {
    let score = 0;

    // 키워드 매칭
    for (const kw of pattern.keywords) {
      if (msg.includes(kw)) score += 0.3;
    }

    // 정규식 매칭
    for (const p of pattern.patterns) {
      if (p.test(message)) score += 0.5;
    }

    // 엔티티 추출
    const entities: Record<string, string> = {};
    if (pattern.entityExtractors) {
      for (const ext of pattern.entityExtractors) {
        const match = message.match(ext.pattern);
        if (match) {
          entities[ext.name] = match[1];
          score += 0.2;
        }
      }
    }

    if (score > 0) {
      scores.push({ type: pattern.type, score: Math.min(score, 1), entities });
    }
  }

  // 정렬
  scores.sort((a, b) => b.score - a.score);

  // 복합 의도 감지 (2개 이상 의도가 높은 점수)
  const highScores = scores.filter(s => s.score >= 0.4);
  if (highScores.length >= 2) {
    logger.info(MOD, `복합 의도 감지: ${highScores.map(s => s.type).join("+")}`);
    return {
      type: "복합",
      confidence: highScores[0].score,
      entities: highScores[0].entities,
      subIntents: highScores.map(s => ({ type: s.type, confidence: s.score, entities: s.entities })),
    };
  }

  if (scores.length > 0) {
    const best = scores[0];
    logger.info(MOD, `의도: ${best.type} (${(best.score * 100).toFixed(0)}%)`);
    return { type: best.type, confidence: best.score, entities: best.entities };
  }

  return { type: "일반질문", confidence: 0.5, entities: {} };
}

// 복합 질문 분해
export function decomposeQuery(message: string): string[] {
  // "그리고", "또", "그 다음", "또한" 기준으로 분해
  const separators = /(?:그리고|또한|그\s*다음에?|그\s*외에?|아[,\s]*그리고|[,，])\s*/;
  const parts = message.split(separators).filter(p => p.trim().length > 3);
  if (parts.length <= 1) return [message];
  logger.info(MOD, `질문 분해: ${parts.length}개`);
  return parts;
}

// 의도별 최적 처리 경로 제안
export function suggestProcessingPath(intent: Intent): {
  model: "local" | "haiku" | "sonnet";
  tools: string[];
  approach: string;
} {
  switch (intent.type) {
    case "이관계산":
      return { model: "local", tools: ["transfer_calculate"], approach: "로컬 계산 → 즉시 응답" };
    case "체크리스트":
      return { model: "local", tools: ["checklist_monthly"], approach: "로컬 생성 → 즉시 응답" };
    case "퀴즈":
      return { model: "local", tools: ["quiz_generate"], approach: "로컬 출제 → 즉시 응답" };
    case "법령조회":
      return { model: "local", tools: ["law_search", "law_get_article"], approach: "벡터 검색 → 조항 인용" };
    case "인사":
      return { model: "haiku", tools: [], approach: "경량 모델 응답" };
    case "복합":
      return { model: "sonnet", tools: intent.subIntents?.map(s => suggestProcessingPath(s).tools).flat() || [], approach: "복합 분석 → 멀티스텝" };
    default:
      return { model: "sonnet", tools: ["chroma_search"], approach: "AI 분석" };
  }
}
