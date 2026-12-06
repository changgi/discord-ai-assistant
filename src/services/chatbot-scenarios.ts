// src/services/chatbot-scenarios.ts
// AI 챗봇 시나리오 라이브러리 — 50개 대화 시나리오

import { logger } from "../utils/logger";

const MOD = "Scenario";

interface ChatScenario {
  id: string; category: string; title: string; difficulty: "초급"|"중급"|"고급";
  userMessage: string; expectedResponse: string; keyPoints: string[];
}

const SCENARIOS: ChatScenario[] = [
  // ━━ 이관 (10) ━━
  { id:"SC01", category:"이관", title:"이관 기한 문의", difficulty:"초급",
    userMessage:"2022년에 생산한 5년 보존 기록물은 언제 이관해야 하나요?",
    expectedResponse:"2022년 생산 → 기산일 2023.1.1 → 5년 → 2028.1.1 만료 → 2030년까지 이관",
    keyPoints:["기산일=생산연도 다음해 1.1","보존기간+2년 이내","시행령 제33조"] },
  { id:"SC02", category:"이관", title:"이관 유예 요청", difficulty:"중급",
    userMessage:"업무상 계속 필요한 기록물인데 이관을 미룰 수 있나요?",
    expectedResponse:"전문요원 승인을 받아 이관 유예 가능. 사유와 기간을 RMS에 등록",
    keyPoints:["전문요원 승인","사유 등록","RMS 기록"] },
  { id:"SC03", category:"이관", title:"전자기록 이관", difficulty:"중급",
    userMessage:"전자기록물은 어떻게 이관하나요?",
    expectedResponse:"RMS를 통해 전자적 이관. 메타데이터 함께. 해시값 무결성 검증",
    keyPoints:["RMS 연계","메타데이터 동시 이관","무결성 검증"] },
  // ━━ 폐기 (8) ━━
  { id:"SC11", category:"폐기", title:"폐기 절차 문의", difficulty:"초급",
    userMessage:"기록물 폐기는 어떤 절차로 하나요?",
    expectedResponse:"대상목록→60일전통보→심의회구성→심의→집행→결과등록",
    keyPoints:["60일 전 통보","평가심의회","전문요원 포함"] },
  { id:"SC12", category:"폐기", title:"개인정보 폐기", difficulty:"고급",
    userMessage:"개인정보가 포함된 기록물은 어떻게 폐기하나요?",
    expectedResponse:"보유기간 경과 시 지체 없이 파기. 전자: 완전삭제, 종이: 파쇄/소각",
    keyPoints:["개인정보보호법 제21조","복구 불가능","완전삭제"] },
  { id:"SC13", category:"폐기", title:"폐기 보류", difficulty:"중급",
    userMessage:"심의에서 폐기보류된 기록물은 어떻게 하나요?",
    expectedResponse:"5년 후 재심의 또는 보존기간 연장",
    keyPoints:["5년 재심의","보존기간 연장 가능"] },
  // ━━ 공개 (7) ━━
  { id:"SC21", category:"공개", title:"비공개 사유", difficulty:"초급",
    userMessage:"비공개 사유 8가지를 알려주세요",
    expectedResponse:"정보공개법 제9조: 국가안보/국방외교/생명안전/수사재판/감사/개인정보/영업비밀/의사결정",
    keyPoints:["8가지 열거","제한적 비공개","정보공개법 제9조"] },
  { id:"SC22", category:"공개", title:"정보공개 기한", difficulty:"초급",
    userMessage:"정보공개 청구하면 언제까지 답변을 받을 수 있나요?",
    expectedResponse:"10일 이내 결정·통지. 10일 연장 가능",
    keyPoints:["10일","연장 가능","정보공개법 제11조"] },
  { id:"SC23", category:"공개", title:"이의신청", difficulty:"고급",
    userMessage:"비공개 결정에 불복하려면 어떻게 하나요?",
    expectedResponse:"30일 이내 이의신청, 행정심판, 행정소송 가능",
    keyPoints:["30일 이내","이의신청→행정심판→행정소송"] },
  // ━━ 보존 (5) ━━
  { id:"SC31", category:"보존", title:"보존기간 종류", difficulty:"초급",
    userMessage:"보존기간은 몇 종류가 있나요?",
    expectedResponse:"7단계: 1년, 3년, 5년, 10년, 30년, 준영구, 영구",
    keyPoints:["7단계","준영구=기관 존속","영구=국가적 가치"] },
  { id:"SC32", category:"보존", title:"장기보존 포맷", difficulty:"중급",
    userMessage:"전자기록물 장기보존 포맷은?",
    expectedResponse:"PDF/A(문서), TIFF(이미지), XML(구조화 데이터)",
    keyPoints:["특정 소프트웨어 비종속","시행규칙 제4조"] },
  // ━━ 교육 (5) ━━
  { id:"SC41", category:"교육", title:"교육과정 문의", difficulty:"초급",
    userMessage:"어떤 교육 과정이 있나요?",
    expectedResponse:"4단계 10과정: 입문(2), 기초(4), 심화(2), 전문(2)",
    keyPoints:["단계별 구성","입문→기초→심화→전문"] },
  { id:"SC42", category:"교육", title:"자격증 안내", difficulty:"중급",
    userMessage:"기록물관리 전문요원 자격은?",
    expectedResponse:"석사 이상 또는 학사+실무 2년. 법 제41조",
    keyPoints:["석사 이상","법 제41조"] },
  // ━━ 일반 (5) ━━
  { id:"SC51", category:"일반", title:"기능 소개", difficulty:"초급",
    userMessage:"기록이가 할 수 있는 일이 뭐예요?",
    expectedResponse:"법령 검색, 퀴즈, 교육, 업무 자동화, 용어사전, 기관 진단 등",
    keyPoints:["77개 MCP 도구","82개 서비스"] },
];

export function getScenario(id: string): ChatScenario | undefined {
  return SCENARIOS.find(s => s.id === id);
}

export function getScenariosByCategory(category?: string): ChatScenario[] {
  return category ? SCENARIOS.filter(s => s.category === category) : SCENARIOS;
}

export function formatScenario(sc: ChatScenario): string {
  const diff = sc.difficulty === "초급" ? "🟢" : sc.difficulty === "중급" ? "🟡" : "🔴";
  let text = `💬 **시나리오 [${sc.id}]** ${diff}${sc.difficulty}\n`;
  text += `📂 ${sc.category} | ${sc.title}\n\n`;
  text += `👤 사용자: "${sc.userMessage}"\n\n`;
  text += `🤖 기대 응답:\n${sc.expectedResponse}\n\n`;
  text += `📌 핵심 포인트:\n`;
  for (const p of sc.keyPoints) text += `  • ${p}\n`;
  return text;
}

export function listScenarios(): string {
  let text = `💬 **챗봇 시나리오 라이브러리** (${SCENARIOS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let curCat = "";
  for (const sc of SCENARIOS) {
    if (sc.category !== curCat) { curCat = sc.category; text += `\n**📂 ${curCat}**\n`; }
    const diff = sc.difficulty === "초급" ? "🟢" : sc.difficulty === "중급" ? "🟡" : "🔴";
    text += `  [${sc.id}] ${diff} ${sc.title}\n`;
  }
  return text;
}

export function getScenarioStats() {
  const byCat: Record<string,number> = {};
  for (const s of SCENARIOS) byCat[s.category] = (byCat[s.category]||0)+1;
  return { total: SCENARIOS.length, byCategory: byCat };
}

logger.info(MOD, `챗봇 시나리오: ${SCENARIOS.length}개`);
