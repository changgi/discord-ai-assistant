// src/services/quality-scorer.ts
// 응답 품질을 자동 평가하여 프롬프트 개선 포인트를 발견

import { logger } from "../utils/logger";
import * as fs from "fs";
import * as path from "path";

const MOD = "Quality";

export interface QualityScore {
  overall: number;           // 0-100
  dimensions: {
    completeness: number;    // 답변 완성도 (질문의 모든 부분에 답했는가)
    accuracy: number;        // 정확성 (법령 인용 포함 여부)
    actionability: number;   // 실행가능성 (구체적 행동 안내 포함)
    clarity: number;         // 명확성 (구조화, 가독성)
    empathy: number;         // 공감성 (사용자 상황 고려)
  };
  flags: string[];           // 개선 필요 플래그
  suggestions: string[];     // 개선 제안
}

export interface ConversationEval {
  channelId: string;
  query: string;
  response: string;
  agentType: string;
  score: QualityScore;
  timestamp: string;
}

const EVAL_PATH = path.join(process.cwd(), "data", "quality-evals.jsonl");

// ── 자동 품질 평가 ──
export function evaluateResponse(query: string, response: string, agentType: string): QualityScore {
  const flags: string[] = [];
  const suggestions: string[] = [];

  // 1. 완성도 (0-100)
  let completeness = 70; // 기본점수
  const questionWords = query.match(/[?？]|(뭐|어떻게|왜|언제|어디|몇|얼마|무엇)/g);
  if (questionWords && questionWords.length > 1 && response.length < 200) {
    completeness -= 20;
    flags.push("short_response_for_complex_question");
    suggestions.push("복합 질문에 대한 응답이 짧습니다. 각 부분에 대해 개별 답변을 제공하세요.");
  }
  if (response.length > 100) completeness += 15;
  if (response.includes("예를 들") || response.includes("예시")) completeness += 10;

  // 2. 정확성 (법령 인용 여부)
  let accuracy = 60;
  const lawCitations = response.match(/제\d+조/g);
  const lawNames = response.match(/(공공기록물법|시행령|시행규칙|정보공개법|전자정부법|개인정보보호법)/g);
  if (lawCitations && lawCitations.length > 0) accuracy += 20;
  if (lawNames && lawNames.length > 0) accuracy += 15;
  if (agentType === "legal" && !lawCitations) {
    accuracy -= 30;
    flags.push("legal_no_citation");
    suggestions.push("법령해석 에이전트는 반드시 근거 법령을 인용해야 합니다.");
  }

  // 3. 실행가능성 (구체적 행동 안내)
  let actionability = 50;
  const actionPatterns = /(하세요|합니다|필요합니다|해야|단계|절차|방법|~으로|먼저|다음으로)/g;
  const actionMatches = response.match(actionPatterns);
  if (actionMatches && actionMatches.length > 2) actionability += 30;
  if (response.includes("1)") || response.includes("1.") || response.includes("① ")) {
    actionability += 15; // 단계별 안내
  }

  // 4. 명확성 (구조화)
  let clarity = 60;
  if (response.includes("**") || response.includes("## ")) clarity += 15; // 포맷팅
  if (response.length > 2000) {
    clarity -= 15;
    flags.push("too_long");
    suggestions.push("응답이 너무 깁니다. 핵심을 먼저 요약하고 상세 내용을 뒤에 배치하세요.");
  }
  if (response.split("\n").length > 3) clarity += 10; // 줄바꿈으로 구분

  // 5. 공감성
  let empathy = 60;
  const empathyPatterns = /(이해|도움|궁금|추가|더 알고 싶|편하|걱정)/g;
  if (response.match(empathyPatterns)) empathy += 20;
  if (response.includes("죄송") || response.includes("유감")) empathy += 10;

  // 범위 클램핑
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const dimensions = {
    completeness: clamp(completeness),
    accuracy: clamp(accuracy),
    actionability: clamp(actionability),
    clarity: clamp(clarity),
    empathy: clamp(empathy),
  };

  // 종합 점수 (가중 평균)
  const weights = { completeness: 0.25, accuracy: 0.30, actionability: 0.20, clarity: 0.15, empathy: 0.10 };
  const overall = Math.round(
    dimensions.completeness * weights.completeness +
    dimensions.accuracy * weights.accuracy +
    dimensions.actionability * weights.actionability +
    dimensions.clarity * weights.clarity +
    dimensions.empathy * weights.empathy
  );

  // 전체 점수 기반 추가 제안
  if (overall < 50) {
    suggestions.push("전체적인 응답 품질 개선이 필요합니다. 프롬프트를 재검토하세요.");
  } else if (overall >= 85) {
    suggestions.push("훌륭한 응답입니다!");
  }

  return { overall, dimensions, flags, suggestions };
}

// ── 평가 기록 ──
export function recordEvaluation(channelId: string, query: string, response: string, agentType: string) {
  const score = evaluateResponse(query, response, agentType);
  const evaluation: ConversationEval = {
    channelId, query: query.slice(0, 200), response: response.slice(0, 500),
    agentType, score, timestamp: new Date().toISOString(),
  };

  try {
    const dir = path.dirname(EVAL_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(EVAL_PATH, JSON.stringify(evaluation) + "\n");
  } catch { /* non-critical */ }

  if (score.flags.length > 0) {
    logger.warn(MOD, `품질 경고 [${agentType}]: ${score.flags.join(", ")} (${score.overall}점)`);
  }

  return score;
}

// ── 품질 리포트 ──
export function getQualityReport(days = 7): {
  avgOverall: number;
  avgByAgent: Record<string, number>;
  totalEvals: number;
  topFlags: Array<{ flag: string; count: number }>;
  trend: "improving" | "stable" | "declining";
} {
  try {
    if (!fs.existsSync(EVAL_PATH)) return { avgOverall: 0, avgByAgent: {}, totalEvals: 0, topFlags: [], trend: "stable" };

    const lines = fs.readFileSync(EVAL_PATH, "utf-8").split("\n").filter(Boolean);
    const cutoff = Date.now() - days * 86400000;
    const evals = lines
      .map(l => { try { return JSON.parse(l) as ConversationEval; } catch { return null; } })
      .filter((e): e is ConversationEval => e !== null && new Date(e.timestamp).getTime() > cutoff);

    if (evals.length === 0) return { avgOverall: 0, avgByAgent: {}, totalEvals: 0, topFlags: [], trend: "stable" };

    const avgOverall = Math.round(evals.reduce((s, e) => s + e.score.overall, 0) / evals.length);

    // 에이전트별 평균
    const agentGroups: Record<string, number[]> = {};
    for (const e of evals) {
      if (!agentGroups[e.agentType]) agentGroups[e.agentType] = [];
      agentGroups[e.agentType].push(e.score.overall);
    }
    const avgByAgent: Record<string, number> = {};
    for (const [agent, scores] of Object.entries(agentGroups)) {
      avgByAgent[agent] = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    }

    // 플래그 빈도
    const flagCounts = new Map<string, number>();
    for (const e of evals) {
      for (const f of e.score.flags) {
        flagCounts.set(f, (flagCounts.get(f) || 0) + 1);
      }
    }
    const topFlags = [...flagCounts.entries()]
      .map(([flag, count]) => ({ flag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // 추세 (전반부 vs 후반부)
    const mid = Math.floor(evals.length / 2);
    const firstHalf = evals.slice(0, mid).reduce((s, e) => s + e.score.overall, 0) / Math.max(mid, 1);
    const secondHalf = evals.slice(mid).reduce((s, e) => s + e.score.overall, 0) / Math.max(evals.length - mid, 1);
    const trend = secondHalf > firstHalf + 3 ? "improving" : secondHalf < firstHalf - 3 ? "declining" : "stable";

    return { avgOverall, avgByAgent, totalEvals: evals.length, topFlags, trend };
  } catch {
    return { avgOverall: 0, avgByAgent: {}, totalEvals: 0, topFlags: [], trend: "stable" };
  }
}
