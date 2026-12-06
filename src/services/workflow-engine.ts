// src/services/workflow-engine.ts
// 기록관리 워크플로우 자동화 — 업무 프로세스 정의·실행·추적

import { logger } from "../utils/logger";

const MOD = "Workflow";

interface WorkflowStep {
  id: string; name: string; description: string;
  responsible: string; deadline?: string; legalBasis?: string;
  status: "대기" | "진행중" | "완료" | "지연";
}

interface Workflow {
  id: string; name: string; category: string; description: string;
  steps: WorkflowStep[]; totalSteps: number; currentStep: number;
}

const WORKFLOW_TEMPLATES: Omit<Workflow, "currentStep">[] = [
  {
    id: "WF-TRANSFER", name: "기록물 이관", category: "이관", description: "처리과→기록관 이관 전체 프로세스",
    totalSteps: 8,
    steps: [
      { id:"T1", name:"이관 대상 확인", description:"RMS에서 보존기간 만료 기록물 목록 조회", responsible:"기록관리담당", legalBasis:"시행령 제33조", status:"대기" },
      { id:"T2", name:"이관 목록 작성", description:"이관 대상 기록물 목록 작성 및 검토", responsible:"기록관리담당", status:"대기" },
      { id:"T3", name:"기록물 정리 점검", description:"편철 상태, 메타데이터, 누락 확인", responsible:"처리과담당", status:"대기" },
      { id:"T4", name:"개인정보 확인", description:"개인정보 포함 기록물 비공개 분류", responsible:"기록관리담당", legalBasis:"정보공개법 제9조", status:"대기" },
      { id:"T5", name:"이관 실시", description:"RMS를 통한 전자적 이관 실행", responsible:"기록관리담당", status:"대기" },
      { id:"T6", name:"무결성 검증", description:"해시값 비교로 무결성 확인", responsible:"시스템관리자", status:"대기" },
      { id:"T7", name:"인수인계 확인", description:"기록관 인수 확인 및 서명", responsible:"기록관담당", status:"대기" },
      { id:"T8", name:"이관 완료 등록", description:"이관 결과를 시스템에 등록", responsible:"기록관리담당", status:"대기" },
    ],
  },
  {
    id: "WF-DISPOSE", name: "기록물 폐기", category: "폐기", description: "보존기간 만료 기록물 폐기 전체 프로세스",
    totalSteps: 7,
    steps: [
      { id:"D1", name:"폐기 대상 확인", description:"보존기간 만료 기록물 목록 추출", responsible:"기록관리담당", status:"대기" },
      { id:"D2", name:"폐기 목록 작성", description:"폐기 예정 목록 작성", responsible:"기록관리담당", status:"대기" },
      { id:"D3", name:"60일 전 통보", description:"영구기록물관리기관에 폐기 예정 통보", responsible:"기록관리담당", legalBasis:"시행령 제43조", deadline:"폐기 60일 전", status:"대기" },
      { id:"D4", name:"심의회 구성", description:"기록물평가심의회 구성 (전문요원 포함 5~7인)", responsible:"관리자", legalBasis:"법 제27조", status:"대기" },
      { id:"D5", name:"심의 실시", description:"폐기/보류/연장 심의 및 결정", responsible:"심의위원", status:"대기" },
      { id:"D6", name:"폐기 집행", description:"전자: 완전삭제, 종이: 파쇄/소각", responsible:"기록관리담당", status:"대기" },
      { id:"D7", name:"폐기 결과 등록", description:"폐기 결과를 시스템에 기록", responsible:"기록관리담당", legalBasis:"법 제28조", status:"대기" },
    ],
  },
  {
    id: "WF-RECLASS", name: "비공개 재분류", category: "공개", description: "5년 주기 비공개 기록물 재분류",
    totalSteps: 5,
    steps: [
      { id:"R1", name:"대상 추출", description:"5년 경과 비공개 기록물 목록 추출", responsible:"기록관리담당", status:"대기" },
      { id:"R2", name:"사유 검토", description:"비공개 사유 소멸 여부 검토 (8가지)", responsible:"기록관리담당", legalBasis:"정보공개법 제9조", status:"대기" },
      { id:"R3", name:"재분류 결정", description:"공개/비공개 유지/부분공개 결정", responsible:"업무담당+전문요원", status:"대기" },
      { id:"R4", name:"시스템 반영", description:"RMS에 공개여부 변경 등록", responsible:"기록관리담당", status:"대기" },
      { id:"R5", name:"결과 보고", description:"재분류 결과 보고 및 정보목록 갱신", responsible:"기록관리담당", status:"대기" },
    ],
  },
];

export function getWorkflow(workflowId: string): Workflow | undefined {
  const tmpl = WORKFLOW_TEMPLATES.find(w => w.id === workflowId);
  if (!tmpl) return undefined;
  return { ...tmpl, currentStep: 0 };
}

export function listWorkflows(): string {
  let text = `🔄 **기록관리 워크플로우 템플릿** (${WORKFLOW_TEMPLATES.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const wf of WORKFLOW_TEMPLATES) {
    text += `📋 **[${wf.id}] ${wf.name}** (${wf.totalSteps}단계)\n   ${wf.description}\n\n`;
  }
  return text;
}

export function formatWorkflow(wf: Workflow): string {
  let text = `🔄 **${wf.name}** [${wf.category}]\n${wf.description}\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (let i = 0; i < wf.steps.length; i++) {
    const s = wf.steps[i];
    const icon = s.status === "완료" ? "✅" : s.status === "진행중" ? "🔄" : s.status === "지연" ? "🔴" : "⬜";
    text += `${icon} **${i+1}. ${s.name}**\n`;
    text += `   ${s.description}\n`;
    text += `   담당: ${s.responsible}`;
    if (s.legalBasis) text += ` | 근거: ${s.legalBasis}`;
    if (s.deadline) text += ` | 기한: ${s.deadline}`;
    text += "\n\n";
  }
  return text;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 감사 대비 자가진단 체크리스트 (50항목)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface AuditCheckItem {
  id: string; area: string; item: string; legalBasis: string; weight: number;
}

const AUDIT_CHECKLIST: AuditCheckItem[] = [
  // 조직·인력 (8)
  { id:"AC01", area:"조직·인력", item:"기록물관리 전문요원 배치", legalBasis:"법 제41조", weight:5 },
  { id:"AC02", area:"조직·인력", item:"전문요원 자격요건 충족", legalBasis:"법 제41조", weight:3 },
  { id:"AC03", area:"조직·인력", item:"기록관리 담당자 지정", legalBasis:"시행령 제7조", weight:3 },
  { id:"AC04", area:"조직·인력", item:"기록관리 교육 실시 (연 8시간+)", legalBasis:"-", weight:2 },
  { id:"AC05", area:"조직·인력", item:"기록관리위원회 구성·운영", legalBasis:"법 제38조", weight:2 },
  { id:"AC06", area:"조직·인력", item:"기록물평가심의회 구성", legalBasis:"법 제27조", weight:3 },
  { id:"AC07", area:"조직·인력", item:"업무 인수인계 시 기록물 이관", legalBasis:"시행령 제8조", weight:2 },
  { id:"AC08", area:"조직·인력", item:"전문요원 직무 전담 보장", legalBasis:"법 제41조", weight:2 },
  // 기준·정책 (7)
  { id:"AC09", area:"기준·정책", item:"기록관리기준표 수립·정비", legalBasis:"시행령 제25조", weight:5 },
  { id:"AC10", area:"기준·정책", item:"보존기간 책정 적정성", legalBasis:"시행령 제26조", weight:3 },
  { id:"AC11", area:"기준·정책", item:"비공개 세부기준 수립", legalBasis:"정보공개법 제9조", weight:3 },
  { id:"AC12", area:"기준·정책", item:"기록관리 규정/지침 제정", legalBasis:"-", weight:2 },
  { id:"AC13", area:"기준·정책", item:"전자기록물 관리 지침", legalBasis:"시행규칙 제4조", weight:2 },
  { id:"AC14", area:"기준·정책", item:"비밀기록물 관리 지침", legalBasis:"법 제32조", weight:2 },
  { id:"AC15", area:"기준·정책", item:"재난 대비 복구 계획 수립", legalBasis:"-", weight:2 },
  // 생산·등록 (5)
  { id:"AC16", area:"생산·등록", item:"기록물 생산·접수 즉시 등록", legalBasis:"법 제11조", weight:3 },
  { id:"AC17", area:"생산·등록", item:"분류·편철 적정성", legalBasis:"법 제12조", weight:3 },
  { id:"AC18", area:"생산·등록", item:"메타데이터 충실도", legalBasis:"시행규칙", weight:2 },
  { id:"AC19", area:"생산·등록", item:"생산현황 통보 (3월 말)", legalBasis:"시행령 제34조", weight:5 },
  { id:"AC20", area:"생산·등록", item:"기록물 등록번호 부여 체계", legalBasis:"시행령", weight:2 },
  // 이관·보존 (8)
  { id:"AC21", area:"이관·보존", item:"이관 기한 준수 (2년 이내)", legalBasis:"시행령 제33조", weight:5 },
  { id:"AC22", area:"이관·보존", item:"이관 지연 건수 0건", legalBasis:"시행령 제33조", weight:3 },
  { id:"AC23", area:"이관·보존", item:"이관 목록 정확성", legalBasis:"-", weight:2 },
  { id:"AC24", area:"이관·보존", item:"보존시설 환경 기준 충족 (18-22°C, 40-55%)", legalBasis:"시행규칙", weight:3 },
  { id:"AC25", area:"이관·보존", item:"영구보존 기록물 매체 수록", legalBasis:"법 제22조", weight:2 },
  { id:"AC26", area:"이관·보존", item:"이중보존 실시", legalBasis:"-", weight:2 },
  { id:"AC27", area:"이관·보존", item:"전자기록물 장기보존 포맷 변환", legalBasis:"시행규칙 제4조", weight:3 },
  { id:"AC28", area:"이관·보존", item:"무결성 검증 정기 실시", legalBasis:"-", weight:2 },
  // 폐기·평가 (6)
  { id:"AC29", area:"폐기·평가", item:"연간 폐기 심의 실시", legalBasis:"법 제27조", weight:5 },
  { id:"AC30", area:"폐기·평가", item:"폐기 60일 전 통보", legalBasis:"시행령 제43조", weight:3 },
  { id:"AC31", area:"폐기·평가", item:"폐기 결과 기록", legalBasis:"법 제28조", weight:2 },
  { id:"AC32", area:"폐기·평가", item:"개인정보 포함 기록물 완전삭제", legalBasis:"개인정보보호법 제21조", weight:3 },
  { id:"AC33", area:"폐기·평가", item:"폐기보류 기록물 재심의", legalBasis:"-", weight:2 },
  { id:"AC34", area:"폐기·평가", item:"보존기간 연장 기록물 관리", legalBasis:"-", weight:1 },
  // 공개·서비스 (6)
  { id:"AC35", area:"공개·서비스", item:"비공개 재분류 실시 (5년 주기)", legalBasis:"정보공개법 제9조", weight:5 },
  { id:"AC36", area:"공개·서비스", item:"정보목록 최신화", legalBasis:"정보공개법 제8조", weight:2 },
  { id:"AC37", area:"공개·서비스", item:"원문정보공개 시스템 운영", legalBasis:"-", weight:2 },
  { id:"AC38", area:"공개·서비스", item:"사전정보공표 실시", legalBasis:"정보공개법 제7조", weight:2 },
  { id:"AC39", area:"공개·서비스", item:"정보공개 청구 기한 준수 (10일)", legalBasis:"정보공개법 제11조", weight:3 },
  { id:"AC40", area:"공개·서비스", item:"기록물 열람·복제 서비스", legalBasis:"-", weight:1 },
  // 시스템 (5)
  { id:"AC41", area:"시스템", item:"기록관리시스템(RMS) 정상 운영", legalBasis:"시행령 제5조", weight:5 },
  { id:"AC42", area:"시스템", item:"RMS 기능 요건 충족", legalBasis:"시행규칙", weight:3 },
  { id:"AC43", area:"시스템", item:"정보보안 조치 이행", legalBasis:"전자정부법 제56조", weight:3 },
  { id:"AC44", area:"시스템", item:"백업·복구 체계 구축", legalBasis:"-", weight:2 },
  { id:"AC45", area:"시스템", item:"접근 권한 관리", legalBasis:"개인정보보호법 제29조", weight:2 },
];

export function runAuditDiagnosis(
  answers: Record<string, boolean>
): { score: number; maxScore: number; grade: string; byArea: Record<string, { score: number; max: number }>; failedItems: AuditCheckItem[] } {
  let score = 0, maxScore = 0;
  const byArea: Record<string, { score: number; max: number }> = {};
  const failedItems: AuditCheckItem[] = [];

  for (const item of AUDIT_CHECKLIST) {
    if (!byArea[item.area]) byArea[item.area] = { score: 0, max: 0 };
    byArea[item.area].max += item.weight;
    maxScore += item.weight;
    if (answers[item.id]) {
      score += item.weight;
      byArea[item.area].score += item.weight;
    } else {
      failedItems.push(item);
    }
  }

  const pct = Math.round(score / maxScore * 100);
  const grade = pct >= 90 ? "A" : pct >= 75 ? "B" : pct >= 60 ? "C" : pct >= 40 ? "D" : "F";

  return { score, maxScore, grade, byArea, failedItems };
}

export function formatAuditDiagnosis(result: ReturnType<typeof runAuditDiagnosis>): string {
  const pct = Math.round(result.score / result.maxScore * 100);
  let text = `📋 **감사 대비 자가진단 결과**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📊 종합: **${result.grade}** (${result.score}/${result.maxScore}, ${pct}%)\n\n`;
  text += `📋 **영역별 점수**\n`;
  for (const [area, data] of Object.entries(result.byArea)) {
    const p = Math.round(data.score / data.max * 100);
    const bar = "█".repeat(Math.round(p / 10)) + "░".repeat(10 - Math.round(p / 10));
    text += `  ${p >= 75 ? "🟢" : p >= 50 ? "🟡" : "🔴"} ${area}: ${data.score}/${data.max} (${p}%) ${bar}\n`;
  }
  if (result.failedItems.length > 0) {
    text += `\n⚠️ **미충족 항목** (${result.failedItems.length}건)\n`;
    for (const item of result.failedItems.slice(0, 10)) {
      text += `  🔴 [${item.id}] ${item.item} (${item.legalBasis})\n`;
    }
  }
  return text;
}

export function getAuditChecklistItems(): string {
  let text = `📋 **감사 대비 자가진단 체크리스트** (${AUDIT_CHECKLIST.length}항목)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let curArea = "";
  for (const item of AUDIT_CHECKLIST) {
    if (item.area !== curArea) { curArea = item.area; text += `\n**📂 ${curArea}**\n`; }
    text += `  ☐ [${item.id}] ${item.item} (${item.legalBasis}) [${item.weight}점]\n`;
  }
  return text;
}

// ━━ 뉴스레터 자동 생성 ━━

export function generateNewsletter(data: {
  period: string; highlights: string[]; lawChanges: string[];
  upcomingDeadlines: string[]; tips: string[];
}): string {
  let text = `📰 **기록관리 뉴스레터** (${data.period})\n`;
  text += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `📢 **주요 소식**\n`;
  for (const h of data.highlights) text += `  • ${h}\n`;
  if (data.lawChanges.length > 0) {
    text += `\n⚖️ **법령 동향**\n`;
    for (const l of data.lawChanges) text += `  • ${l}\n`;
  }
  text += `\n📅 **다가오는 기한**\n`;
  for (const d of data.upcomingDeadlines) text += `  • ${d}\n`;
  text += `\n💡 **이달의 팁**\n`;
  for (const t of data.tips) text += `  • ${t}\n`;
  text += `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `국가기록원 기록관리교육센터 | ${new Date().toISOString().slice(0, 10)}\n`;
  return text;
}

logger.info(MOD, `워크플로우 ${WORKFLOW_TEMPLATES.length}개, 감사진단 ${AUDIT_CHECKLIST.length}항목`);
