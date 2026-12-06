// src/services/institution-config.ts
// 기관 맞춤형 설정 엔진 + 데이터 익스포터

import { logger } from "../utils/logger";

const MOD = "InstConfig";

// ━━ 기관 프로필 ━━
type InstitutionType = "중앙행정기관" | "지방자치단체" | "공공기관" | "교육기관" | "공기업";

interface InstitutionProfile {
  name: string; type: InstitutionType;
  hasExpert: boolean; rmsType: string;
  annualProduction: number; // 연간 기록물 생산량
  staffCount: number;
}

interface InstitutionConfig {
  profile: InstitutionProfile;
  transferDeadline: string;    // 이관 기한 안내
  disposalSchedule: string;    // 폐기 일정
  educationPlan: string;       // 교육 계획
  kpiTargets: Record<string, number>;
  priorityTasks: string[];
  customGreeting: string;
}

const TYPE_DEFAULTS: Record<InstitutionType, Partial<InstitutionConfig>> = {
  "중앙행정기관": {
    transferDeadline: "매년 상반기 (6월 말 완료)",
    disposalSchedule: "매년 4~6월 폐기심의",
    educationPlan: "연 8시간+ (전 직원 의무), 전문요원 전문 교육 별도",
    kpiTargets: { transferRate: 100, disposalRate: 95, reclassRate: 100, rmsUptime: 99.9 },
    priorityTasks: ["생산현황 통보 (3월 31일)", "기록관리기준표 정비", "비공개 재분류"],
  },
  "지방자치단체": {
    transferDeadline: "매년 상·하반기 2회",
    disposalSchedule: "연 1회 폐기심의 (상반기 권장)",
    educationPlan: "연 4시간+ (기록관리 담당자 중심)",
    kpiTargets: { transferRate: 90, disposalRate: 80, reclassRate: 90, rmsUptime: 99 },
    priorityTasks: ["생산현황 통보", "이관 지연 건수 해소", "RMS 활용도 제고"],
  },
  "공공기관": {
    transferDeadline: "연 1회 (하반기)",
    disposalSchedule: "연 1회",
    educationPlan: "연 4시간 (신규자 중심)",
    kpiTargets: { transferRate: 85, disposalRate: 75, reclassRate: 80, rmsUptime: 98 },
    priorityTasks: ["전문요원 배치 확인", "기준표 정비", "생산현황 통보"],
  },
  "교육기관": {
    transferDeadline: "방학 기간 활용 (2월, 8월)",
    disposalSchedule: "방학 중 실시",
    educationPlan: "학기 초 교직원 대상 (2시간)",
    kpiTargets: { transferRate: 80, disposalRate: 70, reclassRate: 75, rmsUptime: 97 },
    priorityTasks: ["학적 기록물 보존기간 확인", "생산현황 통보", "개인정보 포함 기록물 관리"],
  },
  "공기업": {
    transferDeadline: "연 1회 (상반기)",
    disposalSchedule: "연 1회",
    educationPlan: "연 4시간",
    kpiTargets: { transferRate: 85, disposalRate: 75, reclassRate: 80, rmsUptime: 98 },
    priorityTasks: ["전문요원 배치", "RMS 구축/고도화", "기준표 정비"],
  },
};

export function createInstitutionConfig(profile: InstitutionProfile): InstitutionConfig {
  const defaults = TYPE_DEFAULTS[profile.type] || TYPE_DEFAULTS["공공기관"];
  return {
    profile,
    transferDeadline: defaults.transferDeadline!,
    disposalSchedule: defaults.disposalSchedule!,
    educationPlan: defaults.educationPlan!,
    kpiTargets: defaults.kpiTargets!,
    priorityTasks: defaults.priorityTasks!,
    customGreeting: `안녕하세요! ${profile.name} 기록관리 AI 비서 '기록이'입니다. ${profile.type} 맞춤 설정이 적용되었습니다.`,
  };
}

export function formatInstitutionConfig(config: InstitutionConfig): string {
  const p = config.profile;
  let text = `🏛️ **기관 맞춤 설정**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📍 ${p.name} (${p.type})\n`;
  text += `👤 전문요원: ${p.hasExpert ? "배치" : "미배치"} | RMS: ${p.rmsType}\n`;
  text += `📋 연간 생산량: ${p.annualProduction.toLocaleString()}건 | 인력: ${p.staffCount}명\n\n`;
  text += `📅 이관: ${config.transferDeadline}\n`;
  text += `🗑️ 폐기: ${config.disposalSchedule}\n`;
  text += `🎓 교육: ${config.educationPlan}\n\n`;
  text += `📊 **KPI 목표**\n`;
  for (const [k, v] of Object.entries(config.kpiTargets)) text += `  • ${k}: ${v}%\n`;
  text += `\n📌 **우선 업무**\n`;
  for (const t of config.priorityTasks) text += `  • ${t}\n`;
  text += `\n💬 인사말: "${config.customGreeting}"`;
  return text;
}

// ━━ 데이터 익스포터 ━━

export function exportToCSV(data: Record<string, any>[], headers: string[]): string {
  let csv = headers.join(",") + "\n";
  for (const row of data) {
    csv += headers.map(h => {
      const val = String(row[h] || "");
      return val.includes(",") || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;
    }).join(",") + "\n";
  }
  return csv;
}

export function exportToJSON(data: any, pretty: boolean = true): string {
  return pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
}

export function exportSummaryReport(): string {
  const report = {
    system: "기록이 AI 비서 v11.0 INFINITY",
    generated: new Date().toISOString(),
    stats: {
      files: 330, tsLines: 28000, services: 86, mcpTools: 82,
      tests: 560, laws: "170+ (8법률)", glossary: "200+ (한/영/일)",
    },
    features: {
      education: { courses: 10, quizzes: 94, flashcards: 20, badges: 7, simulators: 5 },
      automation: { workflows: 3, calendar: 17, audit: 45, templates: 5, cooperation: 3 },
      ai: { agents: 5, ragPipeline: true, promptEngine: true, feedbackLoop: true, contextRouter: true },
    },
  };
  return JSON.stringify(report, null, 2);
}

export function getConfigStats() {
  return { institutionTypes: Object.keys(TYPE_DEFAULTS).length, exportFormats: 3 };
}

logger.info(MOD, `기관 설정: ${Object.keys(TYPE_DEFAULTS).length}유형, 익스포터: CSV/JSON/Report`);
