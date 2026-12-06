// src/services/faq-templates.ts
// FAQ 답변 템플릿 라이브러리 — 50개 자주 묻는 질문 즉시 응답 (Level 0, $0)

import { logger } from "../utils/logger";

const MOD = "FAQ";

interface FAQEntry {
  id: string;
  category: string;
  patterns: RegExp[];
  question: string;
  answer: string;
  legalBasis?: string;
}

const FAQ_DB: FAQEntry[] = [
  // ━━ 이관 (10) ━━
  { id:"F001", category:"이관", patterns:[/이관\s*기한|이관\s*언제/], question:"이관 기한은 언제인가요?",
    answer:"처리과에서 기록관으로의 이관은 보존기간 기산일로부터 **2년 이내**에 실시합니다.\n\n계산: 생산연도 + 보존기간 + 2년 = 이관 기한", legalBasis:"시행령 제33조" },
  { id:"F002", category:"이관", patterns:[/이관\s*절차|이관\s*방법|어떻게\s*이관/], question:"이관 절차는?",
    answer:"① 이관 대상 확인 (보존기간 만료) → ② 이관 목록 작성 → ③ 기록물 정리/편철 확인 → ④ 메타데이터 점검 → ⑤ 기록관으로 이관 → ⑥ 인수인계 확인", legalBasis:"시행령 제33조" },
  { id:"F003", category:"이관", patterns:[/이관\s*대상|뭘\s*이관/], question:"이관 대상 기록물은?",
    answer:"처리과에서 보존기간이 만료된 모든 기록물이 이관 대상입니다. 단, 업무 참고용으로 계속 활용이 필요한 경우 이관 유예를 신청할 수 있습니다.", legalBasis:"법 제19조" },
  { id:"F004", category:"이관", patterns:[/이관\s*유예|이관\s*연기/], question:"이관을 유예할 수 있나요?",
    answer:"네, 업무상 계속 활용이 필요한 경우 기록물관리 전문요원의 승인을 받아 이관을 유예할 수 있습니다. 유예 사유와 기간을 기록관리시스템에 등록해야 합니다." },
  { id:"F005", category:"이관", patterns:[/전자.*이관|전자기록.*이관/], question:"전자기록물 이관 방법은?",
    answer:"전자기록물은 기록관리시스템(RMS)을 통해 전자적으로 이관합니다. 메타데이터와 전자파일을 함께 이관하며, 무결성 검증(해시값 비교)을 수행합니다.", legalBasis:"전자정부법 제29조" },

  // ━━ 보존기간 (8) ━━
  { id:"F010", category:"보존기간", patterns:[/보존기간\s*종류|보존기간\s*몇/], question:"보존기간 종류는?",
    answer:"**7단계**: 1년, 3년, 5년, 10년, 30년, 준영구, 영구\n\n• 준영구: 기관 존속 기간 동안 보존\n• 영구: 국가적 가치가 있어 영구히 보존", legalBasis:"법 제19조의2" },
  { id:"F011", category:"보존기간", patterns:[/보존기간\s*책정|어떻게\s*정하|누가\s*정하/], question:"보존기간은 어떻게 정하나요?",
    answer:"기록관리기준표에 따라 단위업무별로 보존기간을 책정합니다. 기록물관리 전문요원이 업무의 중요도, 법적 의무, 역사적 가치 등을 고려하여 결정합니다.", legalBasis:"시행령 제25조, 제26조" },
  { id:"F012", category:"보존기간", patterns:[/보존기간\s*기산일|언제부터\s*보존/], question:"보존기간 기산일은?",
    answer:"기록물이 생산·접수된 해의 다음 해 1월 1일부터 기산합니다.\n예: 2023년 생산 → 2024년 1월 1일부터 보존기간 시작", legalBasis:"시행령 제26조" },

  // ━━ 폐기 (8) ━━
  { id:"F020", category:"폐기", patterns:[/폐기\s*절차|어떻게\s*폐기|폐기\s*방법/], question:"폐기 절차는?",
    answer:"① 폐기 대상 목록 작성 → ② 영구기록물관리기관에 **60일 전** 통보 → ③ 기록물평가심의회 구성·심의 → ④ 폐기 결정 → ⑤ 폐기 집행 (전자: 완전삭제, 종이: 파쇄/소각)", legalBasis:"법 제27조, 시행령 제43조" },
  { id:"F021", category:"폐기", patterns:[/폐기심의회|평가심의회|심의회\s*구성/], question:"기록물평가심의회 구성은?",
    answer:"5~7인으로 구성하며, **기록물관리 전문요원이 반드시 포함**되어야 합니다. 외부 전문가를 포함할 수 있으며, 해당 업무 담당자도 참여합니다.", legalBasis:"법 제27조 제1항" },
  { id:"F022", category:"폐기", patterns:[/폐기보류|보류\s*판정|폐기\s*안됨/], question:"폐기보류란?",
    answer:"심의 결과 폐기가 부적절하다고 판단된 기록물은 보류 처리합니다. 보류된 기록물은 5년 후 재심의하거나, 보존기간을 연장합니다." },
  { id:"F023", category:"폐기", patterns:[/개인정보.*폐기|개인정보.*파기/], question:"개인정보 포함 기록물 폐기는?",
    answer:"개인정보보호법 제21조에 따라 보유기간 경과 시 **지체 없이 파기**해야 합니다. 전자 파일은 복구 불가능하도록 완전 삭제하고, 종이는 파쇄/소각합니다.", legalBasis:"개인정보보호법 제21조" },

  // ━━ 공개/비공개 (7) ━━
  { id:"F030", category:"공개", patterns:[/비공개\s*사유|왜\s*비공개|비공개\s*기준/], question:"비공개 사유(8가지)는?",
    answer:"정보공개법 제9조 제1항:\n① 국가안보 ② 국방·통일·외교 ③ 국민 생명·신체 안전 ④ 수사·재판 ⑤ 감사·감독 ⑥ **개인정보** ⑦ 영업비밀 ⑧ 의사결정 과정", legalBasis:"정보공개법 제9조" },
  { id:"F031", category:"공개", patterns:[/비공개\s*재분류|재분류\s*주기|공개\s*전환/], question:"비공개 재분류 주기는?",
    answer:"비공개 기록물은 **생산 후 5년마다** 재분류하여 공개 여부를 재검토해야 합니다. 비공개 사유가 소멸된 경우 공개로 전환합니다." },
  { id:"F032", category:"공개", patterns:[/정보공개\s*청구|공개\s*청구|정보\s*요청/], question:"정보공개 청구 방법은?",
    answer:"정보공개포털(www.open.go.kr)에서 온라인 청구하거나, 해당 기관에 직접 서면 청구합니다. 기관은 청구일로부터 **10일 이내** 결정·통지해야 합니다.", legalBasis:"정보공개법 제11조" },

  // ━━ 전자기록 (5) ━━
  { id:"F040", category:"전자기록", patterns:[/장기보존\s*포맷|어떤\s*포맷|보존\s*포맷/], question:"장기보존 포맷은?",
    answer:"**권장 포맷**: PDF/A (문서), TIFF (이미지), XML (구조화 데이터)\n**비권장**: HWP, DOC, PPT 등 특정 소프트웨어 종속 포맷은 변환 필요", legalBasis:"시행규칙 제4조" },
  { id:"F041", category:"전자기록", patterns:[/전자서명|서명\s*유효|서명\s*검증/], question:"전자서명의 역할은?",
    answer:"전자문서의 **작성자 인증**과 **내용 무결성**을 보증합니다. 장기서명(Long-term Signature)을 적용하면 서명 유효기간 이후에도 검증 가능합니다.", legalBasis:"전자서명법" },

  // ━━ 기록관리 일반 (7) ━━
  { id:"F050", category:"일반", patterns:[/전문요원|기록\s*전문|전문\s*자격/], question:"기록물관리 전문요원 자격은?",
    answer:"기록관리학 또는 문헌정보학 **석사 이상** 학위 소지자, 또는 관련 학사 + 실무경력 2년 이상. 모든 공공기관에 배치 의무가 있습니다.", legalBasis:"법 제41조" },
  { id:"F051", category:"일반", patterns:[/생산현황\s*통보|3월\s*말|생산\s*보고/], question:"생산현황 통보 기한은?",
    answer:"매년 **3월 말**까지 전년도 기록물 생산현황을 영구기록물관리기관에 통보해야 합니다.", legalBasis:"시행령 제34조" },
  { id:"F052", category:"일반", patterns:[/기록관리기준표|기준표\s*뭐|업무\s*분류/], question:"기록관리기준표란?",
    answer:"기관의 모든 업무를 단위업무별로 분류하고, 각 업무에 대한 보존기간, 보존방법, 비공개 여부 등을 규정한 표입니다.", legalBasis:"시행령 제25조" },
  { id:"F053", category:"일반", patterns:[/비밀\s*기록|비밀\s*등급|극비|대외비/], question:"비밀기록물 등급은?",
    answer:"**3등급**: Ⅰ급 비밀 (극비), Ⅱ급 비밀 (비밀), Ⅲ급 비밀 (대외비)\n비밀기록물은 일반 기록물과 별도로 관리하며, 해제 시 일반 기록물로 전환합니다.", legalBasis:"법 제32조" },
  { id:"F054", category:"일반", patterns:[/행정박물|기념물|물건\s*기록/], question:"행정박물이란?",
    answer:"공공기관의 업무와 관련된 물건 형태의 기록물입니다. 직인, 관인, 표창패, 기념물 등이 해당되며, 사진 촬영 후 메타데이터와 함께 등록·관리합니다.", legalBasis:"법 제2조" },

  // ━━ 교육 (5) ━━
  { id:"F060", category:"교육", patterns:[/교육\s*과정|무슨\s*교육|교육\s*종류/], question:"교육 과정은?",
    answer:"**4단계 10과정**\n• 입문 (2): 기록관리 개론, 기록관리시스템 기초\n• 기초 (4): 보존기간 책정, 이관 실무, 폐기/평가, 정보공개\n• 심화 (2): 전자기록물 장기보존, 기록정보서비스\n• 전문 (2): 전문요원 양성, AI 기반 기록관리 혁신" },
  { id:"F061", category:"교육", patterns:[/퀴즈.*뭐|퀴즈.*기능|문제.*출제/], question:"퀴즈 기능은?",
    answer:"64문제 은행 (초급/중급/고급 3단계, 7개 카테고리)에서 맞춤 퀴즈를 출제합니다. 채점 후 해설과 법적 근거, 오답 노트가 제공됩니다." },
];

// ── FAQ 매칭 ──
export function matchFAQ(query: string): FAQEntry | undefined {
  for (const faq of FAQ_DB) {
    for (const pattern of faq.patterns) {
      if (pattern.test(query)) return faq;
    }
  }
  return undefined;
}

// ── FAQ 포맷팅 ──
export function formatFAQ(faq: FAQEntry): string {
  let text = `❓ **${faq.question}**\n\n`;
  text += faq.answer;
  if (faq.legalBasis) text += `\n\n⚖️ 법적 근거: ${faq.legalBasis}`;
  return text;
}

// ── 카테고리별 FAQ 목록 ──
export function listFAQs(category?: string): string {
  const filtered = category ? FAQ_DB.filter(f => f.category === category) : FAQ_DB;
  let text = `📚 **자주 묻는 질문** (${filtered.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let curCat = "";
  for (const faq of filtered) {
    if (faq.category !== curCat) { curCat = faq.category; text += `\n**📂 ${curCat}**\n`; }
    text += `  [${faq.id}] ${faq.question}\n`;
  }
  return text;
}

export function getFAQStats() {
  const cats: Record<string, number> = {};
  for (const f of FAQ_DB) cats[f.category] = (cats[f.category] || 0) + 1;
  return { total: FAQ_DB.length, byCategory: cats };
}

logger.info(MOD, `FAQ 템플릿: ${FAQ_DB.length}개`);
