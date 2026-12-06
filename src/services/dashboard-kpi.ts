// src/services/dashboard-kpi.ts
// 기록관리 대시보드 — 실시간 KPI 7개 + 민원 응대 + 기관간 협력

import { logger } from "../utils/logger";

const MOD = "Dashboard";

// ━━ 대시보드 KPI ━━
interface KPIData {
  transferRate: number;      // 이관 이행률 (%)
  disposalRate: number;      // 폐기 처리율 (%)
  reclassRate: number;       // 재분류 완료율 (%)
  productionReport: boolean; // 생산현황 통보 완료
  expertAssigned: boolean;   // 전문요원 배치
  trainingHours: number;     // 교육 이수 시간
  rmsUptime: number;         // RMS 가동률 (%)
}

export function generateDashboard(kpi: KPIData): string {
  const overall = Math.round(
    (kpi.transferRate * 0.2 + kpi.disposalRate * 0.15 + kpi.reclassRate * 0.15 +
    (kpi.productionReport ? 100 : 0) * 0.2 + (kpi.expertAssigned ? 100 : 0) * 0.15 +
    Math.min(kpi.trainingHours / 8 * 100, 100) * 0.05 + kpi.rmsUptime * 0.1)
  );

  const grade = overall >= 90 ? "A" : overall >= 75 ? "B" : overall >= 60 ? "C" : overall >= 40 ? "D" : "F";

  let text = `📊 **기록관리 대시보드**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  text += `🏆 종합: **${grade}** (${overall}점)\n\n`;

  const items = [
    { icon:"📦", label:"이관 이행률", value:`${kpi.transferRate}%`, target:"100%", ok: kpi.transferRate >= 90 },
    { icon:"🗑️", label:"폐기 처리율", value:`${kpi.disposalRate}%`, target:"100%", ok: kpi.disposalRate >= 80 },
    { icon:"🔓", label:"재분류 완료율", value:`${kpi.reclassRate}%`, target:"100%", ok: kpi.reclassRate >= 80 },
    { icon:"📋", label:"생산현황 통보", value: kpi.productionReport ? "완료" : "미완료", target:"완료", ok: kpi.productionReport },
    { icon:"👤", label:"전문요원 배치", value: kpi.expertAssigned ? "배치" : "미배치", target:"배치", ok: kpi.expertAssigned },
    { icon:"🎓", label:"교육 이수", value:`${kpi.trainingHours}시간`, target:"8시간+", ok: kpi.trainingHours >= 8 },
    { icon:"💻", label:"RMS 가동률", value:`${kpi.rmsUptime}%`, target:"99%+", ok: kpi.rmsUptime >= 99 },
  ];

  for (const item of items) {
    const status = item.ok ? "🟢" : "🔴";
    text += `${status} ${item.icon} ${item.label}: **${item.value}** (목표: ${item.target})\n`;
  }

  const alerts = items.filter(i => !i.ok);
  if (alerts.length > 0) {
    text += `\n⚠️ **경고** (${alerts.length}건)\n`;
    for (const a of alerts) text += `  🔴 ${a.label}: ${a.value} → 목표 미달\n`;
  }

  return text;
}

// ━━ 민원 응대 자동화 ━━
interface ComplaintTemplate {
  id: string; type: string; subject: string; body: string; legalBasis: string;
}

const COMPLAINT_TEMPLATES: ComplaintTemplate[] = [
  {
    id: "CT01", type: "정보공개_공개결정",
    subject: "정보공개 결정 통지서",
    body: `귀하가 청구하신 정보공개에 대하여 다음과 같이 결정하였음을 알려드립니다.

■ 청구 내용: {content}
■ 결정 사항: 공개
■ 공개 일시: {date}
■ 공개 방법: {method}
■ 수수료: {fee}

정보공개법 제13조에 따라 위와 같이 통지합니다.`,
    legalBasis: "정보공개법 제11조, 제13조"
  },
  {
    id: "CT02", type: "정보공개_비공개결정",
    subject: "정보 비공개 결정 통지서",
    body: `귀하가 청구하신 정보공개에 대하여 다음과 같이 비공개 결정하였음을 알려드립니다.

■ 청구 내용: {content}
■ 결정 사항: 비공개
■ 비공개 사유: 정보공개법 제9조 제1항 제{reason}호 해당
■ 사유 설명: {explanation}

※ 비공개 결정에 불복하는 경우 30일 이내에 이의신청을 하실 수 있습니다.`,
    legalBasis: "정보공개법 제9조, 제18조"
  },
  {
    id: "CT03", type: "이의신청_답변",
    subject: "이의신청 결정 통지서",
    body: `귀하의 이의신청에 대하여 다음과 같이 결정하였음을 알려드립니다.

■ 원 결정 내용: {original}
■ 이의신청 내용: {appeal}
■ 결정 사항: {decision}
■ 결정 사유: {reason}

※ 이 결정에 불복하는 경우 행정심판 또는 행정소송을 제기할 수 있습니다.`,
    legalBasis: "정보공개법 제18조, 제19조, 제20조"
  },
  {
    id: "CT04", type: "기록물_열람신청",
    subject: "기록물 열람 허가 통지서",
    body: `귀하의 기록물 열람 신청에 대하여 다음과 같이 허가하였음을 알려드립니다.

■ 열람 대상: {target}
■ 열람 일시: {date}
■ 열람 장소: {location}
■ 주의 사항: 원본 훼손 금지, 복제 시 사전 승인 필요`,
    legalBasis: "공공기록물법 제30조"
  },
  {
    id: "CT05", type: "민원일반_안내",
    subject: "민원 안내",
    body: `귀하의 문의에 대하여 안내드립니다.

■ 문의 내용: {content}
■ 답변: {answer}
■ 관련 법령: {legalBasis}

추가 문의 사항이 있으시면 연락 주시기 바랍니다.`,
    legalBasis: "-"
  },
];

export function getComplaintTemplate(type: string): ComplaintTemplate | undefined {
  return COMPLAINT_TEMPLATES.find(t => t.type === type || t.id === type);
}

export function fillComplaintTemplate(templateId: string, vars: Record<string, string>): string {
  const tmpl = COMPLAINT_TEMPLATES.find(t => t.id === templateId || t.type === templateId);
  if (!tmpl) return "템플릿을 찾을 수 없습니다.";

  let body = tmpl.body;
  for (const [key, value] of Object.entries(vars)) {
    body = body.replace(new RegExp(`\\{${key}\\}`, "g"), value);
  }

  return `📄 **${tmpl.subject}**\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n${body}\n\n⚖️ 근거: ${tmpl.legalBasis}`;
}

export function listComplaintTemplates(): string {
  let text = `📄 **민원 응대 템플릿** (${COMPLAINT_TEMPLATES.length}종)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const t of COMPLAINT_TEMPLATES) {
    text += `[${t.id}] **${t.subject}** (${t.type})\n  근거: ${t.legalBasis}\n\n`;
  }
  return text;
}

// ━━ 기관간 협력 도구 ━━
interface CooperationDoc {
  type: "이관협의서" | "수집요청서" | "교류협약서";
  fromInstitution: string;
  toInstitution: string;
  content: string;
  date: string;
}

export function generateCooperationDoc(doc: CooperationDoc): string {
  const templates: Record<string, string> = {
    "이관협의서": `📋 **기록물 이관 협의서**
━━━━━━━━━━━━━━━━━━━━━━━━

■ 이관 기관: ${doc.fromInstitution}
■ 수령 기관: ${doc.toInstitution}
■ 협의 일자: ${doc.date}

1. 이관 대상: ${doc.content}
2. 이관 방법: 전자적 이관 (RMS 연계) / 실물 이관
3. 이관 일정: 협의일로부터 30일 이내
4. 무결성 검증: 해시값 비교를 통한 검증 실시
5. 인수인계: 이관 목록 기반 인수인계서 작성

⚖️ 근거: 공공기록물법 제19조, 시행령 제33조`,

    "수집요청서": `📋 **기록물 수집 요청서**
━━━━━━━━━━━━━━━━━━━━━━━━

■ 요청 기관: ${doc.fromInstitution}
■ 대상 기관: ${doc.toInstitution}
■ 요청 일자: ${doc.date}

1. 수집 대상: ${doc.content}
2. 수집 목적: 역사적·학술적 가치를 고려한 기록물 수집
3. 수집 방법: 기증/기탁/매입/복제
4. 보존 조건: 영구기록물관리기관의 보존 기준 적용

⚖️ 근거: 공공기록물법 제46조`,

    "교류협약서": `📋 **기록관리 교류 협약서**
━━━━━━━━━━━━━━━━━━━━━━━━

■ 기관 A: ${doc.fromInstitution}
■ 기관 B: ${doc.toInstitution}
■ 체결일: ${doc.date}

1. 교류 내용: ${doc.content}
2. 협력 분야: 기록관리 업무 교류, 교육 공동 실시, 사례 공유
3. 기간: 체결일로부터 2년 (자동 갱신)
4. 담당자 지정: 각 기관 기록관리 전문요원`,
  };

  return templates[doc.type] || "템플릿을 찾을 수 없습니다.";
}

export function getDashboardStats() {
  return { kpiCount: 7, templates: COMPLAINT_TEMPLATES.length, cooperationTypes: 3 };
}

logger.info(MOD, `대시보드 KPI ${7}개, 민원 ${COMPLAINT_TEMPLATES.length}종, 협력 3종`);
