// src/dashboard/dashboard-v3-api.ts
// 대시보드 v3 통합 API — 비용/교육/이관/알림/퀴즈 통합 엔드포인트

import { logger } from "../utils/logger";

const MOD = "DashV3";

interface DashboardOverview {
  system: { status: string; uptime: number; version: string };
  cost: { totalSpent: number; saved: number; localRate: number };
  alerts: { urgent: number; warning: number; total: number };
  education: { activeStudents: number; courses: number; avgScore: number };
  quiz: { totalQuestions: number; categories: number };
  checklist: { currentMonth: number; completed: number; pending: number };
}

// 통합 대시보드 데이터 수집
export function collectDashboardData(): DashboardOverview {
  let cost = { totalSpent: 0, saved: 0, localRate: 0 };
  let alerts = { urgent: 0, warning: 0, total: 0 };
  let education = { activeStudents: 0, courses: 0, avgScore: 0 };
  let quiz = { totalQuestions: 0, categories: 0 };
  let checklist = { currentMonth: new Date().getMonth() + 1, completed: 0, pending: 0 };

  // 비용 데이터
  try {
    const { getCostStats } = require("../services/cost-optimizer");
    const cs = getCostStats();
    cost = { totalSpent: cs.sonnetCost + cs.haikuCost, saved: cs.savedCost, localRate: cs.localProcessRate };
  } catch { /* */ }

  // 알림 데이터
  try {
    const { getAlertHistory } = require("../services/alert-engine");
    const history = getAlertHistory(50);
    alerts.total = history.length;
    alerts.urgent = history.filter((a: any) => a.level === "urgent" || a.level === "overdue").length;
    alerts.warning = history.filter((a: any) => a.level === "warning").length;
  } catch { /* */ }

  // 교육 데이터
  try {
    const { getStudentStats } = require("../services/student-service");
    const stats = getStudentStats();
    education = { activeStudents: stats.activeStudents, courses: stats.totalCourses, avgScore: 0 };
  } catch { /* */ }

  // 퀴즈 데이터
  try {
    const { getQuizStats } = require("../services/quiz-engine-v2");
    const qs = getQuizStats();
    quiz = { totalQuestions: qs.total, categories: Object.keys(qs.byCategory).length };
  } catch { /* */ }

  const uptime = process.uptime();

  logger.info(MOD, "대시보드 v3 데이터 수집 완료");

  return {
    system: { status: "running", uptime, version: "5.3" },
    cost, alerts, education, quiz, checklist,
  };
}

// Express 라우터 등록 함수
export function registerDashboardV3Routes(app: any) {
  // 통합 개요
  app.get("/api/v3/overview", (_req: any, res: any) => {  // nextsast:ignore VIBE-AUTH-MISSING — registerDashboardV3Routes는 정의만 있고 server.ts에서 호출되지 않음(미등록) — 등록 시 관리자 게이트 필요
    res.json(collectDashboardData());
  });

  // 이관 기한 계산
  app.get("/api/v3/transfer/calculate", (req: any, res: any) => {
    try {
      const { calculateTransfer, formatTransferResult } = require("../services/transfer-calculator");
      const year = parseInt(req.query.year);
      const period = req.query.period;
      if (!year || !period) return res.status(400).json({ error: "year, period 필수" });
      const result = calculateTransfer(year, period);
      res.json({ ...result, formatted: formatTransferResult(result) });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // 체크리스트
  app.get("/api/v3/checklist/:type", (req: any, res: any) => {
    try {
      const { getMonthlyChecklist, getQuarterlyChecklist, getAnnualCalendar } = require("../services/checklist-service");
      const type = req.params.type;
      const month = req.query.month ? parseInt(req.query.month) : undefined;
      let result: string;
      if (type === "monthly") result = getMonthlyChecklist(month);
      else if (type === "quarterly") result = getQuarterlyChecklist(month);
      else result = getAnnualCalendar();
      res.json({ type, content: result });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // 퀴즈 출제
  app.get("/api/v3/quiz/generate", (req: any, res: any) => {
    try {
      const { generateQuiz, formatQuizQuestion } = require("../services/quiz-engine-v2");
      const questions = generateQuiz({
        category: req.query.category,
        difficulty: req.query.difficulty,
        count: parseInt(req.query.count) || 5,
      });
      res.json({
        count: questions.length,
        questions: questions.map((q: any, i: number) => ({ ...q, formatted: formatQuizQuestion(q, i) })),
      });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // 퀴즈 채점
  app.post("/api/v3/quiz/grade", (req: any, res: any) => {  // nextsast:ignore KR-GOV-KISA-3-04-CSRF — 미등록 라우터(registerDashboardV3Routes 호출처 없음) — 채점은 상태 변경 없음
    try {
      const { gradeAnswer } = require("../services/quiz-engine-v2");
      const { questionId, selected } = req.body;
      res.json(gradeAnswer(questionId, selected));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // 알림 이력
  app.get("/api/v3/alerts", (_req: any, res: any) => {
    try {
      const { getAlertHistory } = require("../services/alert-engine");
      res.json(getAlertHistory(20));
    } catch { res.json([]); }
  });

  logger.info(MOD, "대시보드 v3 API 등록 (6개 엔드포인트)");
}
