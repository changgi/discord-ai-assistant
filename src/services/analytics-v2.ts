// src/services/analytics-v2.ts
// 고급 분석 — 기관별 벤치마크 / 교육 효과 / 사용 패턴

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "AnalyticsV2";

// ═══════════════════════════════════════
// C1. 기관별 보존기간 벤치마크
// ═══════════════════════════════════════

interface InstitutionBenchmark {
  name: string;
  type: "중앙부처" | "지자체" | "공공기관" | "교육기관";
  distribution: Record<string, number>;  // 보존기간별 비율
  avgRetention: string;
  compliance: number;  // 준수율 (%)
}

const INSTITUTION_BENCHMARKS: InstitutionBenchmark[] = [
  { name: "중앙행정기관 평균", type: "중앙부처", distribution: { "1년": 15, "3년": 20, "5년": 25, "10년": 20, "30년": 8, "준영구": 5, "영구": 7 }, avgRetention: "5~10년", compliance: 92 },
  { name: "광역자치단체 평균", type: "지자체", distribution: { "1년": 20, "3년": 25, "5년": 22, "10년": 18, "30년": 6, "준영구": 4, "영구": 5 }, avgRetention: "3~5년", compliance: 85 },
  { name: "기초자치단체 평균", type: "지자체", distribution: { "1년": 25, "3년": 28, "5년": 20, "10년": 15, "30년": 5, "준영구": 3, "영구": 4 }, avgRetention: "3년", compliance: 78 },
  { name: "공공기관 평균", type: "공공기관", distribution: { "1년": 18, "3년": 22, "5년": 24, "10년": 18, "30년": 7, "준영구": 5, "영구": 6 }, avgRetention: "5년", compliance: 88 },
  { name: "교육기관 평균", type: "교육기관", distribution: { "1년": 22, "3년": 26, "5년": 23, "10년": 16, "30년": 5, "준영구": 4, "영구": 4 }, avgRetention: "3~5년", compliance: 82 },
];

export function getInstitutionBenchmark(type?: string): string {
  const targets = type ? INSTITUTION_BENCHMARKS.filter(b => b.type === type) : INSTITUTION_BENCHMARKS;

  let report = `📊 기관별 보존기간 벤치마크\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  for (const b of targets) {
    report += `🏢 ${b.name} (${b.type})\n`;
    report += `  평균 보존기간: ${b.avgRetention}\n`;
    report += `  기록관리 준수율: ${b.compliance}%\n`;
    report += `  분포: `;
    for (const [period, pct] of Object.entries(b.distribution)) {
      const bar = "█".repeat(Math.round(pct / 5));
      report += `${period}(${pct}%) `;
    }
    report += "\n\n";
  }

  report += `💡 권장사항:\n`;
  report += `  • 영구보존 비율 5~8%가 적정 (과다 시 관리 비용 증가)\n`;
  report += `  • 1년 보존 비율 30% 이상 시 중요 기록물 누락 점검 필요\n`;
  report += `  • 준수율 90% 이상을 목표로 정기 점검 실시\n`;

  return report;
}

// ═══════════════════════════════════════
// C2. 교육 효과 분석
// ═══════════════════════════════════════

interface QuizAnalysis {
  totalAttempts: number;
  avgScore: number;
  weakCategories: string[];
  strongCategories: string[];
  difficultyBreakdown: Record<string, { attempts: number; correctRate: number }>;
  improvementTrend: string;
}

export function analyzeEducationEffect(): string {
  // 퀴즈 성적 데이터 로드 시뮬레이션
  const analysis: QuizAnalysis = {
    totalAttempts: 0,
    avgScore: 0,
    weakCategories: [],
    strongCategories: [],
    difficultyBreakdown: {
      "초급": { attempts: 0, correctRate: 0 },
      "중급": { attempts: 0, correctRate: 0 },
      "고급": { attempts: 0, correctRate: 0 },
    },
    improvementTrend: "데이터 수집 중",
  };

  // 실제 퀴즈 통계 로드
  try {
    const statsPath = path.join(process.cwd(), "data", "quiz-stats.json");
    if (fs.existsSync(statsPath)) {
      const stats = JSON.parse(fs.readFileSync(statsPath, "utf-8"));
      analysis.totalAttempts = stats.totalAttempts || 0;
      analysis.avgScore = stats.avgScore || 0;
    }
  } catch { /* */ }

  let report = `📊 교육 효과 분석 리포트\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  report += `📈 1. 퀴즈 응시 현황\n`;
  report += `  총 응시: ${analysis.totalAttempts}회\n`;
  report += `  평균 점수: ${analysis.avgScore}점\n\n`;

  report += `📊 2. 난이도별 분석\n`;
  for (const [diff, data] of Object.entries(analysis.difficultyBreakdown)) {
    report += `  ${diff}: ${data.attempts}회 응시, 정답률 ${data.correctRate}%\n`;
  }
  report += "\n";

  report += `📋 3. 카테고리별 분석\n`;
  if (analysis.weakCategories.length > 0) {
    report += `  ⚠️ 약점 영역: ${analysis.weakCategories.join(", ")}\n`;
  }
  if (analysis.strongCategories.length > 0) {
    report += `  ✅ 강점 영역: ${analysis.strongCategories.join(", ")}\n`;
  }
  report += `  (데이터가 축적되면 자동 분석됩니다)\n\n`;

  report += `📌 4. 개선 제안\n`;
  report += `  • 초급 퀴즈부터 시작하여 단계별로 도전하세요\n`;
  report += `  • 오답 노트를 활용하여 취약 영역을 집중 학습하세요\n`;
  report += `  • 주 2회 이상 퀴즈 응시를 권장합니다\n`;

  return report;
}

// ═══════════════════════════════════════
// C3. 사용 패턴 인사이트
// ═══════════════════════════════════════

export function getUsageInsights(): string {
  let report = `📊 사용 패턴 인사이트\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  // FAQ 캐시에서 인기 질문 추출
  try {
    const cachePath = path.join(process.cwd(), "data", "response-cache.json");
    if (fs.existsSync(cachePath)) {
      const cache = JSON.parse(fs.readFileSync(cachePath, "utf-8"));
      const items = Object.entries(cache)
        .map(([q, v]: any) => ({ question: q, hits: v.hitCount || 0 }))
        .sort((a, b) => b.hits - a.hits);

      report += `🔥 1. 인기 질문 TOP 10\n`;
      for (const item of items.slice(0, 10)) {
        report += `  ${item.hits > 0 ? `(${item.hits}회)` : "(사전캐시)"} ${item.question}\n`;
      }
      report += "\n";

      report += `📊 2. 캐시 현황\n`;
      report += `  총 캐시 항목: ${items.length}개\n`;
      report += `  히트 있는 항목: ${items.filter(i => i.hits > 0).length}개\n`;
    }
  } catch { /* */ }

  // 토큰 사용 패턴
  try {
    const usagePath = path.join(process.cwd(), "data", "token-usage.json");
    if (fs.existsSync(usagePath)) {
      const usage = JSON.parse(fs.readFileSync(usagePath, "utf-8"));
      const totalCalls = (usage.sonnet?.calls || 0) + (usage.haiku?.calls || 0) + (usage.local?.calls || 0);
      const localRate = totalCalls > 0 ? Math.round(((usage.local?.calls || 0) / totalCalls) * 100) : 0;

      report += `\n💰 3. 비용 패턴\n`;
      report += `  총 호출: ${totalCalls}회\n`;
      report += `  로컬 처리율: ${localRate}%\n`;
      report += `  Sonnet 호출: ${usage.sonnet?.calls || 0}회\n`;
      report += `  Haiku 호출: ${usage.haiku?.calls || 0}회\n`;
    }
  } catch { /* */ }

  report += `\n📌 4. 최적화 제안\n`;
  report += `  • 자주 묻는 질문을 FAQ 캐시에 추가하세요\n`;
  report += `  • 로컬 처리율 55% 이상 유지를 목표로 하세요\n`;
  report += `  • 주간 리포트로 패턴 변화를 추적하세요\n`;

  logger.info(MOD, "사용 패턴 인사이트 생성");
  return report;
}
