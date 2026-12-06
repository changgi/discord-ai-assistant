// src/services/compliance-checker.ts
// 기록관리 법령 준수 자동 점검 시스템
// 기한 경과, 절차 누락, 법정 의무 미이행 탐지

import { logger } from "../utils/logger";
import { calculateTransfer } from "./transfer-calculator";
import { getMonthlyChecklist } from "./checklist-service";

const MOD = "Compliance";

type Severity = "critical" | "warning" | "info";

interface ComplianceIssue {
  severity: Severity;
  category: string;
  title: string;
  description: string;
  legalBasis: string;
  recommendation: string;
}

interface ComplianceReport {
  checkDate: string;
  totalIssues: number;
  critical: ComplianceIssue[];
  warnings: ComplianceIssue[];
  info: ComplianceIssue[];
  score: number; // 0~100
  grade: "A" | "B" | "C" | "D" | "F";
}

// 이관 기한 점검
function checkTransferDeadlines(records: Array<{name:string;year:number;period:string}>): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  const currentYear = new Date().getFullYear();

  for (const r of records) {
    try {
      const result = calculateTransfer(r.year, r.period as any);
      if (result.status === "이관기한경과") {
        issues.push({
          severity: "critical",
          category: "이관",
          title: `이관 기한 경과: ${r.name}`,
          description: `${r.year}년 생산, 보존기간 ${r.period} → 이관 기한 ${result.transferDeadline}년 경과 (${currentYear - result.transferDeadline}년 초과)`,
          legalBasis: "공공기록물법 시행령 제33조",
          recommendation: "즉시 이관 절차를 시작하세요. 기록물평가심의회에 보고가 필요합니다.",
        });
      } else if (result.status === "이관시급") {
        issues.push({
          severity: "warning",
          category: "이관",
          title: `이관 기한 임박: ${r.name}`,
          description: `${r.year}년 생산, 보존기간 ${r.period} → ${result.transferDeadline}년까지 이관 필요`,
          legalBasis: "공공기록물법 시행령 제33조",
          recommendation: "금년 내 이관 계획을 수립하세요.",
        });
      }
    } catch { /* skip */ }
  }

  return issues;
}

// 월별 법정 업무 이행 점검
function checkMonthlyObligations(completedTasks: string[]): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  const month = new Date().getMonth() + 1;

  // 핵심 법정 의무 기한
  const obligations: Array<{month:number;task:string;legalBasis:string;keyword:string}> = [
    { month: 2, task: "전년도 기록물 편철·정리", legalBasis: "시행령 제22조", keyword: "편철" },
    { month: 3, task: "기록물 생산현황 통보", legalBasis: "시행령 제34조", keyword: "생산현황" },
    { month: 6, task: "폐기 대상 기록물 심의", legalBasis: "법 제27조", keyword: "폐기심의" },
    { month: 6, task: "폐기 예정 목록 국가기록원 통보", legalBasis: "법 제27조 제3항", keyword: "폐기통보" },
    { month: 12, task: "기록관리기준표 갱신", legalBasis: "시행령 제25조", keyword: "기준표" },
  ];

  for (const ob of obligations) {
    if (month > ob.month && !completedTasks.some(t => t.includes(ob.keyword))) {
      const overdue = month - ob.month;
      issues.push({
        severity: overdue >= 3 ? "critical" : "warning",
        category: "법정 의무",
        title: `법정 업무 미이행: ${ob.task}`,
        description: `기한(${ob.month}월)이 ${overdue}개월 경과했으나 완료 확인이 없습니다.`,
        legalBasis: ob.legalBasis,
        recommendation: `즉시 ${ob.task} 절차를 진행하세요.`,
      });
    }
  }

  return issues;
}

// 비공개 재분류 점검
function checkDisclosureReview(nonPublicRecords: Array<{name:string;classifiedDate:string}>): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  const now = new Date();

  for (const r of nonPublicRecords) {
    const classifiedDate = new Date(r.classifiedDate);
    const yearsSince = (now.getTime() - classifiedDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000);

    if (yearsSince >= 5) {
      issues.push({
        severity: yearsSince >= 10 ? "critical" : "warning",
        category: "공개 재분류",
        title: `비공개 재분류 필요: ${r.name}`,
        description: `비공개 결정 후 ${Math.floor(yearsSince)}년 경과. 5년 주기 재분류가 필요합니다.`,
        legalBasis: "정보공개법 제9조 제2항",
        recommendation: "비공개 사유 존속 여부를 재검토하고, 공개 전환이 가능한지 확인하세요.",
      });
    }
  }

  return issues;
}

// 종합 컴플라이언스 리포트 생성
export function runComplianceCheck(
  transferRecords: Array<{name:string;year:number;period:string}> = [],
  completedTasks: string[] = [],
  nonPublicRecords: Array<{name:string;classifiedDate:string}> = [],
): ComplianceReport {
  logger.info(MOD, "컴플라이언스 점검 시작");

  const allIssues = [
    ...checkTransferDeadlines(transferRecords),
    ...checkMonthlyObligations(completedTasks),
    ...checkDisclosureReview(nonPublicRecords),
  ];

  const critical = allIssues.filter(i => i.severity === "critical");
  const warnings = allIssues.filter(i => i.severity === "warning");
  const info = allIssues.filter(i => i.severity === "info");

  // 점수 산출 (100점 만점, critical -20, warning -10, info -3)
  const deduction = critical.length * 20 + warnings.length * 10 + info.length * 3;
  const score = Math.max(0, 100 - deduction);
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";

  logger.info(MOD, `점검 완료: ${allIssues.length}건 발견 (점수: ${score}, 등급: ${grade})`);

  return {
    checkDate: new Date().toISOString(),
    totalIssues: allIssues.length,
    critical, warnings, info,
    score, grade,
  };
}

// 리포트 포맷팅
export function formatComplianceReport(report: ComplianceReport): string {
  const gradeEmoji = { A: "🏆", B: "👍", C: "⚠️", D: "🔴", F: "❌" }[report.grade];

  let result = `🔍 기록관리 법령 준수 점검 리포트\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  result += `📅 점검일: ${new Date(report.checkDate).toLocaleDateString("ko-KR")}\n`;
  result += `${gradeEmoji} 등급: ${report.grade} (${report.score}점/100점)\n`;
  result += `📊 발견 사항: ${report.totalIssues}건 (위험 ${report.critical.length} / 경고 ${report.warnings.length} / 정보 ${report.info.length})\n\n`;

  if (report.critical.length > 0) {
    result += `❌ 위험 사항 (즉시 조치 필요)\n`;
    for (const issue of report.critical) {
      result += `\n  🔴 ${issue.title}\n`;
      result += `     ${issue.description}\n`;
      result += `     📖 ${issue.legalBasis}\n`;
      result += `     💡 ${issue.recommendation}\n`;
    }
    result += "\n";
  }

  if (report.warnings.length > 0) {
    result += `⚠️ 경고 사항\n`;
    for (const issue of report.warnings) {
      result += `\n  🟡 ${issue.title}\n`;
      result += `     ${issue.description}\n`;
      result += `     📖 ${issue.legalBasis}\n`;
      result += `     💡 ${issue.recommendation}\n`;
    }
    result += "\n";
  }

  if (report.totalIssues === 0) {
    result += `✅ 모든 법정 의무를 준수하고 있습니다. 훌륭합니다!\n`;
  }

  return result;
}
