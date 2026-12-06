// src/services/institution-analyzer.ts
// 기관별 기록관리 현황 분석기 — 규모별 맞춤 진단 + 개선 가이드

import { logger } from "../utils/logger";

const MOD = "InstitutionAnalyzer";

interface InstitutionProfile {
  name: string;
  type: "중앙행정기관" | "광역자치단체" | "기초자치단체" | "공공기관" | "교육기관";
  size: "대규모" | "중규모" | "소규모";
  annualRecords: number;
  hasRecordsManager: boolean;
  hasRMS: boolean;
  hasArchivesRoom: boolean;
  transferBacklog: number;      // 이관 지연 건수
  disposalCompleted: boolean;   // 연간 폐기 심의 완료
  reclassificationDone: boolean; // 비공개 재분류 완료
  productionReportDone: boolean; // 생산현황 통보 완료
  educationHours: number;       // 연간 교육 시간
}

interface DiagnosisResult {
  institution: string;
  overallScore: number;          // 0~100
  grade: "A" | "B" | "C" | "D" | "F";
  categories: Array<{
    name: string;
    score: number;
    maxScore: number;
    status: "양호" | "보통" | "미흡" | "심각";
    issues: string[];
    recommendations: string[];
  }>;
  priorityActions: string[];
  legalRisks: string[];
}

export function diagnoseInstitution(profile: InstitutionProfile): DiagnosisResult {
  const categories: DiagnosisResult["categories"] = [];
  let totalScore = 0;
  let maxTotal = 0;

  // ── 1. 인력·조직 (25점) ──
  {
    let score = 0; const max = 25;
    const issues: string[] = []; const recs: string[] = [];

    if (profile.hasRecordsManager) { score += 15; }
    else { issues.push("기록물관리 전문요원 미배치"); recs.push("법 제41조에 따라 전문요원 배치 필수 (학위 소지자)"); }

    if (profile.educationHours >= 8) { score += 10; }
    else if (profile.educationHours >= 4) { score += 5; issues.push("교육 시간 부족"); recs.push("연간 8시간 이상 교육 권장"); }
    else { issues.push("교육 미실시 또는 극히 부족"); recs.push("기록관리 기본 교육 즉시 실시 필요"); }

    categories.push({ name: "인력·조직", score, maxScore: max,
      status: score >= 20 ? "양호" : score >= 12 ? "보통" : score >= 5 ? "미흡" : "심각",
      issues, recommendations: recs });
    totalScore += score; maxTotal += max;
  }

  // ── 2. 시스템·시설 (20점) ──
  {
    let score = 0; const max = 20;
    const issues: string[] = []; const recs: string[] = [];

    if (profile.hasRMS) { score += 12; }
    else { issues.push("기록관리시스템(RMS) 미구축"); recs.push("RMS 도입 시급 (시행령 제5조)"); }

    if (profile.hasArchivesRoom) { score += 8; }
    else { issues.push("전용 기록물보존시설 미확보"); recs.push("항온항습 서고 확보 필요 (18-22°C, 40-55%)"); }

    categories.push({ name: "시스템·시설", score, maxScore: max,
      status: score >= 16 ? "양호" : score >= 10 ? "보통" : score >= 5 ? "미흡" : "심각",
      issues, recommendations: recs });
    totalScore += score; maxTotal += max;
  }

  // ── 3. 이관 관리 (20점) ──
  {
    let score = 0; const max = 20;
    const issues: string[] = []; const recs: string[] = [];

    if (profile.transferBacklog === 0) { score += 20; }
    else if (profile.transferBacklog <= 5) { score += 12; issues.push(`이관 지연 ${profile.transferBacklog}건`); recs.push("지연 건 조속 이관 처리"); }
    else if (profile.transferBacklog <= 20) { score += 5; issues.push(`이관 지연 ${profile.transferBacklog}건 — 다수`); recs.push("이관 지연 해소 계획 수립 필요"); }
    else { issues.push(`이관 지연 ${profile.transferBacklog}건 — 심각`); recs.push("이관 지연 해소 TF 구성, 분기별 이관 계획 수립 시급"); }

    categories.push({ name: "이관 관리", score, maxScore: max,
      status: score >= 16 ? "양호" : score >= 10 ? "보통" : score >= 5 ? "미흡" : "심각",
      issues, recommendations: recs });
    totalScore += score; maxTotal += max;
  }

  // ── 4. 폐기·평가 (15점) ──
  {
    let score = 0; const max = 15;
    const issues: string[] = []; const recs: string[] = [];

    if (profile.disposalCompleted) { score += 15; }
    else { issues.push("연간 폐기 심의 미완료"); recs.push("기록물평가심의회 구성 및 폐기 심의 실시 (법 제27조)"); }

    categories.push({ name: "폐기·평가", score, maxScore: max,
      status: score >= 12 ? "양호" : score >= 8 ? "보통" : score >= 4 ? "미흡" : "심각",
      issues, recommendations: recs });
    totalScore += score; maxTotal += max;
  }

  // ── 5. 법정 의무 이행 (20점) ──
  {
    let score = 0; const max = 20;
    const issues: string[] = []; const recs: string[] = [];

    if (profile.productionReportDone) { score += 10; }
    else { issues.push("생산현황 통보 미이행"); recs.push("매년 3월 말까지 통보 필수 (시행령 제34조)"); }

    if (profile.reclassificationDone) { score += 10; }
    else { issues.push("비공개 재분류 미이행"); recs.push("5년 주기 비공개 재분류 실시 필요"); }

    categories.push({ name: "법정 의무", score, maxScore: max,
      status: score >= 16 ? "양호" : score >= 10 ? "보통" : score >= 5 ? "미흡" : "심각",
      issues, recommendations: recs });
    totalScore += score; maxTotal += max;
  }

  // ── 종합 ──
  const overallScore = Math.round(totalScore / maxTotal * 100);
  const grade = overallScore >= 90 ? "A" : overallScore >= 75 ? "B" : overallScore >= 60 ? "C" : overallScore >= 40 ? "D" : "F";

  // 우선 조치사항
  const priorityActions: string[] = [];
  const legalRisks: string[] = [];
  for (const cat of categories) {
    if (cat.status === "심각") {
      priorityActions.push(...cat.recommendations);
      legalRisks.push(`${cat.name} 영역 법적 의무 미이행`);
    } else if (cat.status === "미흡") {
      priorityActions.push(...cat.recommendations.slice(0, 1));
    }
  }

  return {
    institution: profile.name,
    overallScore, grade,
    categories,
    priorityActions: priorityActions.slice(0, 5),
    legalRisks,
  };
}

export function formatDiagnosis(result: DiagnosisResult): string {
  const gradeIcon = { A: "🏆", B: "🟢", C: "🟡", D: "🟠", F: "🔴" };
  let text = `🏛️ **${result.institution} 기록관리 진단 결과**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `${gradeIcon[result.grade]} 종합 등급: **${result.grade}** (${result.overallScore}점/100점)\n\n`;

  text += `📋 **영역별 평가**\n`;
  for (const cat of result.categories) {
    const icon = cat.status === "양호" ? "🟢" : cat.status === "보통" ? "🟡" : cat.status === "미흡" ? "🟠" : "🔴";
    const bar = "█".repeat(Math.round(cat.score / cat.maxScore * 10)) + "░".repeat(10 - Math.round(cat.score / cat.maxScore * 10));
    text += `${icon} ${cat.name}: ${cat.score}/${cat.maxScore} ${bar}\n`;
    for (const issue of cat.issues) text += `   ⚠️ ${issue}\n`;
  }

  if (result.priorityActions.length > 0) {
    text += `\n🚨 **우선 조치사항**\n`;
    for (let i = 0; i < result.priorityActions.length; i++) {
      text += `  ${i+1}. ${result.priorityActions[i]}\n`;
    }
  }

  if (result.legalRisks.length > 0) {
    text += `\n⚖️ **법적 리스크**: ${result.legalRisks.join(", ")}\n`;
  }

  return text;
}

logger.info(MOD, "기관 분석기 로드");
