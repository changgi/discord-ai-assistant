// src/services/quality-evaluator.ts
// AI 응답 품질 자동 평가 — 정확성/완전성/관련성/가독성 4차원 평가

import { logger } from "../utils/logger";

const MOD = "QualityEval";

interface EvalResult {
  questionId: string;
  question: string;
  response: string;
  scores: {
    accuracy: number;       // 정확성 (0~25) — 법령 인용 정확도
    completeness: number;   // 완전성 (0~25) — 질문의 모든 측면 다룸
    relevance: number;      // 관련성 (0~25) — 질문에 대한 직접적 답변
    readability: number;    // 가독성 (0~25) — 구조화, 이해 용이성
  };
  totalScore: number;       // 0~100
  grade: "A" | "B" | "C" | "D" | "F";
  issues: string[];
  suggestions: string[];
}

// ── 자동 평가 ──
export function evaluateResponse(question: string, response: string): EvalResult {
  const scores = {
    accuracy: evaluateAccuracy(question, response),
    completeness: evaluateCompleteness(question, response),
    relevance: evaluateRelevance(question, response),
    readability: evaluateReadability(response),
  };

  const totalScore = scores.accuracy + scores.completeness + scores.relevance + scores.readability;
  const grade = totalScore >= 90 ? "A" : totalScore >= 75 ? "B" : totalScore >= 60 ? "C" : totalScore >= 40 ? "D" : "F";

  const issues: string[] = [];
  const suggestions: string[] = [];

  if (scores.accuracy < 15) { issues.push("법령 인용 부족 또는 부정확"); suggestions.push("조항 번호 명시, 법령명 포함"); }
  if (scores.completeness < 15) { issues.push("질문의 일부 측면 미답변"); suggestions.push("질문의 모든 키워드에 대해 답변"); }
  if (scores.relevance < 15) { issues.push("질문과 관련 없는 내용 포함"); suggestions.push("불필요한 일반론 제거, 핵심 위주"); }
  if (scores.readability < 15) { issues.push("가독성 개선 필요"); suggestions.push("단계별 구조화, 핵심 앞 배치"); }

  return {
    questionId: `QE-${Date.now().toString(36)}`,
    question: question.slice(0, 200),
    response: response.slice(0, 500),
    scores, totalScore, grade, issues, suggestions,
  };
}

// ── 정확성 평가 ──
function evaluateAccuracy(question: string, response: string): number {
  let score = 15; // 기본점

  // 법령 인용 여부
  const hasLawRef = /제\d+조|시행령|시행규칙|법률|정보공개법|전자정부법|개인정보보호법/.test(response);
  if (hasLawRef) score += 5;

  // "~에 따르면", "~에 의하면" 등 근거 표현
  if (/에 따르면|에 의하면|규정하고|명시하고/.test(response)) score += 3;

  // "참고용 안내" 등 주의 표현 (적절한 면책)
  if (/참고|확인.*필요|전문가.*상담/.test(response)) score += 2;

  return Math.min(25, score);
}

// ── 완전성 평가 ──
function evaluateCompleteness(question: string, response: string): number {
  let score = 10;

  // 질문의 핵심 키워드가 응답에 포함되어 있는지
  const qWords = question.replace(/[?？!！.。~～]/g, "").split(/\s+/).filter(w => w.length >= 2);
  const rText = response.toLowerCase();
  const matchCount = qWords.filter(w => rText.includes(w.toLowerCase())).length;
  const matchRate = qWords.length > 0 ? matchCount / qWords.length : 0;
  score += Math.round(matchRate * 10);

  // 응답 길이 (너무 짧으면 감점)
  if (response.length >= 200) score += 3;
  else if (response.length >= 100) score += 1;

  // 절차/단계 제공 여부
  if (/\d\.|1\)|①|Step/.test(response)) score += 2;

  return Math.min(25, score);
}

// ── 관련성 평가 ──
function evaluateRelevance(question: string, response: string): number {
  let score = 15;

  // 질문 의도 파악
  const isHowTo = /어떻게|방법|절차|과정/.test(question);
  const isWhat = /뭐|무엇|정의|뜻/.test(question);
  const isWhen = /언제|기한|기간|시기/.test(question);
  const isWhy = /왜|이유|근거/.test(question);

  // 응답이 질문 유형에 맞는지
  if (isHowTo && /\d\.|절차|단계|방법/.test(response)) score += 5;
  if (isWhat && /.{10,}/.test(response)) score += 5;
  if (isWhen && /\d{4}|년|월|일|기한/.test(response)) score += 5;
  if (isWhy && /이유|때문|근거|법|조/.test(response)) score += 5;

  // 불필요한 서론 감점
  if (/안녕하세요|반갑습니다/.test(response) && question.length > 20) score -= 2;

  return Math.min(25, Math.max(0, score));
}

// ── 가독성 평가 ──
function evaluateReadability(response: string): number {
  let score = 10;

  // 구조화 요소
  if (/\d\.|•|◦|━|─/.test(response)) score += 3;
  if (/\*\*.*\*\*/.test(response)) score += 2; // 강조
  if (response.includes("\n")) score += 2; // 줄바꿈

  // 적절한 길이 (50~500자)
  if (response.length >= 50 && response.length <= 800) score += 3;
  else if (response.length > 800) score += 1; // 너무 길면 약간 감점

  // 이모지 (가독성 향상)
  if (/[📋📊⚖️📅📚🔍💡⚠️✅❌]/.test(response)) score += 2;

  // 마크다운 링크/코드 블록 등
  if (/`[^`]+`|\[.+\]\(.+\)/.test(response)) score += 3;

  return Math.min(25, score);
}

// ── 배치 평가 ──
export function batchEvaluate(
  pairs: Array<{ question: string; response: string }>
): { results: EvalResult[]; averageScore: number; gradeDistribution: Record<string, number> } {
  const results = pairs.map(p => evaluateResponse(p.question, p.response));
  const averageScore = results.reduce((s, r) => s + r.totalScore, 0) / results.length;
  const gradeDistribution: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const r of results) gradeDistribution[r.grade]++;

  return { results, averageScore, gradeDistribution };
}

// ── 포맷팅 ──
export function formatEvalResult(result: EvalResult): string {
  const icon = { A: "🏆", B: "🟢", C: "🟡", D: "🟠", F: "🔴" };
  let text = `📊 **응답 품질 평가**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `${icon[result.grade]} 종합: **${result.grade}** (${result.totalScore}/100)\n\n`;

  const dims = [
    { name: "정확성", score: result.scores.accuracy },
    { name: "완전성", score: result.scores.completeness },
    { name: "관련성", score: result.scores.relevance },
    { name: "가독성", score: result.scores.readability },
  ];

  for (const d of dims) {
    const bar = "█".repeat(Math.round(d.score / 25 * 10)) + "░".repeat(10 - Math.round(d.score / 25 * 10));
    text += `  ${d.name}: ${d.score}/25 ${bar}\n`;
  }

  if (result.issues.length > 0) {
    text += `\n⚠️ 개선점: ${result.issues.join(", ")}\n`;
  }
  if (result.suggestions.length > 0) {
    text += `💡 제안: ${result.suggestions.join(", ")}\n`;
  }

  return text;
}

logger.info(MOD, "응답 품질 평가기 초기화");
