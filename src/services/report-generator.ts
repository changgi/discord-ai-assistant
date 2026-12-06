// src/services/report-generator.ts
// 주간/월간 업무 리포트 자연어 자동 생성 시스템

import { getStats } from "../utils/stats";
import { logger } from "../utils/logger";

const MOD = "Report";

interface ReportData {
  period: string;
  type: "주간" | "월간" | "분기";
  generatedAt: string;
  sections: Array<{ title: string; content: string }>;
}

// 시스템 통계 기반 리포트 데이터 수집
async function collectReportData(): Promise<Record<string, any>> {
  const stats = getStats();

  // 비용 통계
  let costData: Record<string, any> = { totalCost: 0, savedCost: 0, localRate: 0 };
  try {
    const { getCostStats } = await import("./cost-optimizer");
    costData = getCostStats() as any;
  } catch {}

  // 캐시 통계
  let cacheStats: Record<string, any> = { hits: 0, total: 0, hitRate: 0 };
  try {
    const { getCacheStats } = await import("./smart-cache");
    cacheStats = getCacheStats() as any;
  } catch {}

  return {
    stats,
    costData,
    cacheStats,
    date: new Date().toLocaleDateString("ko-KR"),
    month: new Date().getMonth() + 1,
  };
}

// 주간 리포트
export async function generateWeeklyReport(): Promise<string> {
  const data = await collectReportData();
  logger.info(MOD, "주간 리포트 생성");

  const totalQueries = data.stats.totalQueries || 0;
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());

  let report = `📊 주간 업무 리포트\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  report += `📅 ${weekStart.toLocaleDateString("ko-KR")} ~ ${now.toLocaleDateString("ko-KR")}\n\n`;

  // 1. 사용 현황
  report += `📈 사용 현황\n`;
  report += `  총 질의: ${totalQueries}건\n`;
  report += `  캐시 히트율: ${data.cacheStats.hitRate || 0}%\n`;
  report += `  로컬 처리율: ${data.costData.localRate || 0}%\n\n`;

  // 2. 비용
  report += `💰 비용 현황\n`;
  report += `  총 API 비용: $${parseFloat(String(data.costData.totalCost || 0)).toFixed(4)}\n`;
  report += `  절약 비용: $${parseFloat(String(data.costData.savedCost || 0)).toFixed(4)}\n\n`;

  // 3. 에이전트별 처리
  if (data.stats.agentStats) {
    report += `🤖 에이전트별 처리\n`;
    for (const [agent, count] of Object.entries(data.stats.agentStats || {})) {
      report += `  ${agent}: ${count}건\n`;
    }
    report += "\n";
  }

  // 4. 이번 주 업무 팁
  report += `💡 이번 주 참고 사항\n`;
  const month = now.getMonth() + 1;
  try {
    const { getMonthlyChecklist } = await import("./checklist-service");
    const checklist = getMonthlyChecklist(month);
    const lines = checklist.split("\n").filter(l => l.includes("☐")).slice(0, 3);
    for (const line of lines) report += `  ${line.trim()}\n`;
  } catch {
    report += `  ${month}월 업무 체크리스트를 확인하세요.\n`;
  }

  return report;
}

// 월간 리포트
export async function generateMonthlyReport(month?: number): Promise<string> {
  const data = await collectReportData();
  const m = month || new Date().getMonth() + 1;
  logger.info(MOD, `${m}월 월간 리포트 생성`);

  let report = `📊 ${m}월 월간 업무 리포트\n`;
  report += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  report += `📅 생성일: ${data.date}\n\n`;

  // 1. 종합 현황
  report += `📈 종합 현황\n`;
  report += `  총 질의 처리: ${data.stats.totalQueries || 0}건\n`;
  report += `  캐시 히트: ${data.cacheStats.hits || 0}건 (히트율 ${data.cacheStats.hitRate || 0}%)\n`;
  report += `  로컬 처리: ${data.costData.localRate || 0}%\n\n`;

  // 2. 비용 분석
  report += `💰 비용 분석\n`;
  report += `  총 API 비용: $${parseFloat(String(data.costData.totalCost || 0)).toFixed(4)}\n`;
  report += `  캐시/로컬 절약: $${parseFloat(String(data.costData.savedCost || 0)).toFixed(4)}\n`;
  const tc = parseFloat(String(data.costData.totalCost || 0)); const sc = parseFloat(String(data.costData.savedCost || 0)); const savingRate = tc > 0
    ? Math.round((sc / (tc + sc)) * 100) : 0;
  report += `  비용 절감률: ${savingRate}%\n\n`;

  // 3. 에이전트 분석
  report += `🤖 에이전트별 분석\n`;
  if (data.stats.agentStats) {
    const total = Object.values(data.stats.agentStats as Record<string, number>).reduce((a: number, b: number) => a + b, 0);
    for (const [agent, count] of Object.entries(data.stats.agentStats as Record<string, number>)) {
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      report += `  ${agent}: ${count}건 (${pct}%)\n`;
    }
  }
  report += "\n";

  // 4. 법정 업무 이행 점검
  report += `⚖️ 법정 업무 이행 현황\n`;
  try {
    const { getMonthlyChecklist } = await import("./checklist-service");
    const checklist = getMonthlyChecklist(m);
    const required = checklist.split("\n").filter(l => l.includes("🔴"));
    report += `  ${m}월 필수 업무: ${required.length}건\n`;
    for (const line of required) report += `  ${line.trim()}\n`;
  } catch {
    report += `  체크리스트 조회 실패\n`;
  }
  report += "\n";

  // 5. 다음 달 예고
  const nextMonth = m === 12 ? 1 : m + 1;
  report += `📅 ${nextMonth}월 주요 업무 예고\n`;
  try {
    const { getMonthlyChecklist } = await import("./checklist-service");
    const nextChecklist = getMonthlyChecklist(nextMonth);
    const nextRequired = nextChecklist.split("\n").filter(l => l.includes("🔴")).slice(0, 3);
    for (const line of nextRequired) report += `  ${line.trim()}\n`;
  } catch {}

  return report;
}
