// src/services/learning-tracker.ts
// 학습 진도 추적 시스템 — 개인별 학습 이력, 약점 분석, 맞춤 추천

import { logger } from "../utils/logger";
import * as fs from "fs";
import * as path from "path";

const MOD = "LearningTracker";
const DATA_PATH = path.join(process.cwd(), "data", "learning-progress.json");

interface QuizAttempt {
  date: string;
  quizType: "퀴즈" | "모의고사";
  category?: string;
  difficulty?: string;
  totalQuestions: number;
  correctAnswers: number;
  wrongQuestionIds: string[];
  timeSpentMinutes?: number;
}

interface LearnerProfile {
  id: string;
  name: string;
  level: "입문" | "기초" | "심화" | "전문";
  enrollDate: string;
  quizHistory: QuizAttempt[];
  completedCourses: string[];
  totalStudyHours: number;
  streakDays: number;
  lastStudyDate: string;
  badges: string[];
}

interface LearningDB {
  learners: LearnerProfile[];
  lastUpdated: string;
}

function loadDB(): LearningDB {
  try {
    if (fs.existsSync(DATA_PATH)) {
      return JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
    }
  } catch (e) { /* ignore */ }
  return { learners: [], lastUpdated: new Date().toISOString() };
}

function saveDB(db: LearningDB): void {
  db.lastUpdated = new Date().toISOString();
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(db, null, 2), "utf-8");
}

// ── 학습자 등록 ──
export function registerLearner(name: string, level: string = "입문"): LearnerProfile {
  const db = loadDB();
  const id = `L-${Date.now().toString(36).toUpperCase()}`;
  const profile: LearnerProfile = {
    id, name,
    level: level as any,
    enrollDate: new Date().toISOString().slice(0, 10),
    quizHistory: [],
    completedCourses: [],
    totalStudyHours: 0,
    streakDays: 0,
    lastStudyDate: "",
    badges: ["🎓 입학"],
  };
  db.learners.push(profile);
  saveDB(db);
  logger.info(MOD, `학습자 등록: ${name} [${level}]`);
  return profile;
}

// ── 퀴즈 결과 기록 ──
export function recordQuizResult(
  learnerId: string,
  attempt: Omit<QuizAttempt, "date">
): { profile: LearnerProfile; newBadges: string[] } {
  const db = loadDB();
  const learner = db.learners.find(l => l.id === learnerId);
  if (!learner) throw new Error(`학습자를 찾을 수 없습니다: ${learnerId}`);

  const record: QuizAttempt = { ...attempt, date: new Date().toISOString().slice(0, 10) };
  learner.quizHistory.push(record);

  // 연속 학습 체크
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (learner.lastStudyDate === yesterday) {
    learner.streakDays++;
  } else if (learner.lastStudyDate !== today) {
    learner.streakDays = 1;
  }
  learner.lastStudyDate = today;

  // 뱃지 체크
  const newBadges: string[] = [];
  const totalAttempts = learner.quizHistory.length;
  const avgScore = getAverageScore(learner);

  if (totalAttempts >= 10 && !learner.badges.includes("📚 퀴즈 마스터")) {
    learner.badges.push("📚 퀴즈 마스터"); newBadges.push("📚 퀴즈 마스터");
  }
  if (totalAttempts >= 50 && !learner.badges.includes("🏆 퀴즈 챔피언")) {
    learner.badges.push("🏆 퀴즈 챔피언"); newBadges.push("🏆 퀴즈 챔피언");
  }
  if (learner.streakDays >= 7 && !learner.badges.includes("🔥 7일 연속")) {
    learner.badges.push("🔥 7일 연속"); newBadges.push("🔥 7일 연속");
  }
  if (learner.streakDays >= 30 && !learner.badges.includes("⭐ 30일 연속")) {
    learner.badges.push("⭐ 30일 연속"); newBadges.push("⭐ 30일 연속");
  }
  if (avgScore >= 90 && totalAttempts >= 5 && !learner.badges.includes("💎 우수 학습자")) {
    learner.badges.push("💎 우수 학습자"); newBadges.push("💎 우수 학습자");
  }
  if (record.correctAnswers === record.totalQuestions && !learner.badges.includes("🎯 만점 달성")) {
    learner.badges.push("🎯 만점 달성"); newBadges.push("🎯 만점 달성");
  }

  saveDB(db);
  return { profile: learner, newBadges };
}

// ── 약점 분석 ──
export function analyzeWeakness(learnerId: string): {
  weakCategories: Array<{ category: string; errorRate: number }>;
  frequentlyWrong: string[];
  recommendation: string;
} {
  const db = loadDB();
  const learner = db.learners.find(l => l.id === learnerId);
  if (!learner) throw new Error(`학습자를 찾을 수 없습니다: ${learnerId}`);

  // 카테고리별 오답률
  const catErrors: Record<string, { wrong: number; total: number }> = {};
  const wrongIds: Record<string, number> = {};

  for (const attempt of learner.quizHistory) {
    const cat = attempt.category || "전체";
    if (!catErrors[cat]) catErrors[cat] = { wrong: 0, total: 0 };
    catErrors[cat].total += attempt.totalQuestions;
    catErrors[cat].wrong += (attempt.totalQuestions - attempt.correctAnswers);
    for (const qid of attempt.wrongQuestionIds) {
      wrongIds[qid] = (wrongIds[qid] || 0) + 1;
    }
  }

  const weakCategories = Object.entries(catErrors)
    .map(([category, data]) => ({ category, errorRate: Math.round(data.wrong / data.total * 100) }))
    .filter(c => c.errorRate > 40)
    .sort((a, b) => b.errorRate - a.errorRate);

  const frequentlyWrong = Object.entries(wrongIds)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id]) => id);

  // 추천 생성
  let recommendation = "";
  if (weakCategories.length === 0) {
    recommendation = "전 영역 고르게 학습하고 있습니다. 고급 문제에 도전해보세요!";
  } else {
    recommendation = `${weakCategories[0].category} 영역이 취약합니다 (오답률 ${weakCategories[0].errorRate}%). `;
    recommendation += `해당 카테고리의 법령 조항을 복습한 후 집중 퀴즈를 추천합니다.`;
  }

  return { weakCategories, frequentlyWrong, recommendation };
}

// ── 학습 대시보드 ──
export function getLearnerDashboard(learnerId: string): string {
  const db = loadDB();
  const learner = db.learners.find(l => l.id === learnerId);
  if (!learner) return "학습자를 찾을 수 없습니다.";

  const avgScore = getAverageScore(learner);
  const totalQuizzes = learner.quizHistory.length;
  const totalQuestions = learner.quizHistory.reduce((s, a) => s + a.totalQuestions, 0);
  const totalCorrect = learner.quizHistory.reduce((s, a) => s + a.correctAnswers, 0);

  let text = `📊 **${learner.name}님의 학습 현황**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `🎓 레벨: ${learner.level}\n`;
  text += `📅 등록일: ${learner.enrollDate}\n`;
  text += `🔥 연속 학습: ${learner.streakDays}일\n`;
  text += `🏅 뱃지: ${learner.badges.join(" ")}\n\n`;

  text += `📈 **학습 통계**\n`;
  text += `  퀴즈 응시: ${totalQuizzes}회\n`;
  text += `  총 문제: ${totalQuestions}문제\n`;
  text += `  정답률: ${totalQuestions > 0 ? Math.round(totalCorrect/totalQuestions*100) : 0}%\n`;
  text += `  평균 점수: ${avgScore.toFixed(1)}점\n\n`;

  if (totalQuizzes >= 3) {
    const analysis = analyzeWeakness(learnerId);
    if (analysis.weakCategories.length > 0) {
      text += `⚠️ **취약 영역**\n`;
      for (const wc of analysis.weakCategories) {
        text += `  🔴 ${wc.category}: 오답률 ${wc.errorRate}%\n`;
      }
    }
    text += `\n💡 ${analysis.recommendation}\n`;
  }

  return text;
}

function getAverageScore(learner: LearnerProfile): number {
  if (learner.quizHistory.length === 0) return 0;
  const scores = learner.quizHistory.map(a => a.correctAnswers / a.totalQuestions * 100);
  return scores.reduce((s, v) => s + v, 0) / scores.length;
}

export function getLearningStats() {
  const db = loadDB();
  return {
    totalLearners: db.learners.length,
    activeLearners: db.learners.filter(l => {
      const lastStudy = new Date(l.lastStudyDate).getTime();
      return Date.now() - lastStudy < 7 * 86400000;
    }).length,
  };
}
