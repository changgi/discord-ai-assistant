// src/services/adaptive-difficulty.ts
// 적응형 난이도 엔진 — 사용자 수준 자동 감지 + 응답 깊이 조절

import { logger } from "../utils/logger";

const MOD = "Adaptive";

type UserLevel = "입문" | "기초" | "중급" | "고급" | "전문가";

interface UserProfile {
  userId: string; level: UserLevel; score: number; // 0~100
  questionsAsked: number; correctAnswers: number;
  topicExposure: Record<string, number>; // 주제별 노출 횟수
  lastActive: number;
}

interface AdaptiveResponse {
  level: UserLevel; depth: "간단" | "보통" | "상세";
  includeExamples: boolean; includeLegalBasis: boolean;
  includeRelated: boolean; vocabularyLevel: "쉬운말" | "표준" | "전문용어";
}

// ── 수준 감지 규칙 ──
const LEVEL_KEYWORDS: { level: UserLevel; keywords: RegExp[] }[] = [
  { level: "입문", keywords: [/뭐예요/, /알려주세요/, /기본/, /처음/, /초보/] },
  { level: "기초", keywords: [/절차/, /방법/, /어떻게/, /언제/] },
  { level: "중급", keywords: [/법\s*제\d+조/, /시행령/, /근거/, /규정/] },
  { level: "고급", keywords: [/비교/, /차이/, /예외/, /특례/, /해석/] },
  { level: "전문가", keywords: [/ISO\s*\d+/, /OAIS/, /진본성/, /매체변환/, /장기보존\s*전략/] },
];

const profiles = new Map<string, UserProfile>();

export function getUserProfile(userId: string): UserProfile {
  if (!profiles.has(userId)) {
    profiles.set(userId, {
      userId, level: "입문", score: 20,
      questionsAsked: 0, correctAnswers: 0,
      topicExposure: {}, lastActive: Date.now(),
    });
  }
  return profiles.get(userId)!;
}

export function detectUserLevel(query: string, userId?: string): UserLevel {
  let detectedLevel: UserLevel = "기초";
  let maxPriority = 0;

  const priorities: Record<UserLevel, number> = { "입문": 1, "기초": 2, "중급": 3, "고급": 4, "전문가": 5 };

  for (const { level, keywords } of LEVEL_KEYWORDS) {
    for (const kw of keywords) {
      if (kw.test(query) && priorities[level] > maxPriority) {
        detectedLevel = level;
        maxPriority = priorities[level];
      }
    }
  }

  // 사용자 이력 반영
  if (userId) {
    const profile = getUserProfile(userId);
    const historyLevel = profile.level;
    const historyPriority = priorities[historyLevel];
    // 이력과 감지 수준의 가중 평균
    if (historyPriority > maxPriority) detectedLevel = historyLevel;
  }

  return detectedLevel;
}

export function getAdaptiveConfig(level: UserLevel): AdaptiveResponse {
  const configs: Record<UserLevel, AdaptiveResponse> = {
    "입문": { level: "입문", depth: "간단", includeExamples: true, includeLegalBasis: false, includeRelated: false, vocabularyLevel: "쉬운말" },
    "기초": { level: "기초", depth: "보통", includeExamples: true, includeLegalBasis: true, includeRelated: false, vocabularyLevel: "표준" },
    "중급": { level: "중급", depth: "보통", includeExamples: true, includeLegalBasis: true, includeRelated: true, vocabularyLevel: "표준" },
    "고급": { level: "고급", depth: "상세", includeExamples: false, includeLegalBasis: true, includeRelated: true, vocabularyLevel: "전문용어" },
    "전문가": { level: "전문가", depth: "상세", includeExamples: false, includeLegalBasis: true, includeRelated: true, vocabularyLevel: "전문용어" },
  };
  return configs[level];
}

export function updateUserScore(userId: string, correct: boolean, difficulty: number): void {
  const profile = getUserProfile(userId);
  profile.questionsAsked++;
  if (correct) profile.correctAnswers++;

  // ELO-like 점수 갱신
  const expected = 1 / (1 + Math.pow(10, (difficulty - profile.score) / 40));
  const actual = correct ? 1 : 0;
  profile.score = Math.max(0, Math.min(100, profile.score + 10 * (actual - expected)));

  // 수준 갱신
  if (profile.score >= 85) profile.level = "전문가";
  else if (profile.score >= 65) profile.level = "고급";
  else if (profile.score >= 45) profile.level = "중급";
  else if (profile.score >= 25) profile.level = "기초";
  else profile.level = "입문";

  profile.lastActive = Date.now();
}

export function formatUserProfile(userId: string): string {
  const p = getUserProfile(userId);
  const accuracy = p.questionsAsked > 0 ? Math.round(p.correctAnswers / p.questionsAsked * 100) : 0;
  const bar = "█".repeat(Math.round(p.score / 10)) + "░".repeat(10 - Math.round(p.score / 10));
  let text = `👤 **사용자 프로필** (${userId.slice(0,8)})\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `🎯 수준: **${p.level}** (${p.score}점)\n${bar}\n\n`;
  text += `📊 학습 현황:\n  질문: ${p.questionsAsked}회 | 정답: ${p.correctAnswers}회 | 정확도: ${accuracy}%\n\n`;
  const config = getAdaptiveConfig(p.level);
  text += `⚙️ 응답 설정:\n  깊이: ${config.depth} | 용어: ${config.vocabularyLevel} | 예시: ${config.includeExamples ? "포함" : "생략"}\n`;
  return text;
}

logger.info(MOD, "적응형 난이도 엔진 초기화");
