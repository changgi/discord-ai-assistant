// src/services/classification-engine.ts
// 기록물 분류 자동 추천 엔진 — 문서 내용 분석 → 단위업무/보존기간/공개여부 추천

import { logger } from "../utils/logger";

const MOD = "Classification";

// ── 단위업무 분류 체계 ──
interface BusinessFunction {
  code: string;
  name: string;
  majorFunction: string;
  mediumFunction: string;
  retentionPeriod: string;
  disclosure: "공개" | "비공개" | "부분공개";
  disclosureReason?: string;
  keywords: string[];
}

const BUSINESS_FUNCTIONS: BusinessFunction[] = [
  // 총무·행정
  { code:"A01-01", name:"일반문서관리", majorFunction:"총무행정", mediumFunction:"문서관리",
    retentionPeriod:"5년", disclosure:"공개", keywords:["문서","공문","시행","접수","배부","문서관리"] },
  { code:"A01-02", name:"인사기록관리", majorFunction:"총무행정", mediumFunction:"인사관리",
    retentionPeriod:"준영구", disclosure:"비공개", disclosureReason:"개인정보(제9조 제1항 제6호)",
    keywords:["인사","발령","승진","전보","퇴직","임용","성과평가"] },
  { code:"A01-03", name:"예산집행관리", majorFunction:"총무행정", mediumFunction:"예산회계",
    retentionPeriod:"10년", disclosure:"공개", keywords:["예산","집행","결산","세출","회계","지출"] },
  { code:"A01-04", name:"물품관리", majorFunction:"총무행정", mediumFunction:"물품관리",
    retentionPeriod:"5년", disclosure:"공개", keywords:["물품","구매","조달","재물조사","자산"] },
  { code:"A01-05", name:"시설관리", majorFunction:"총무행정", mediumFunction:"시설관리",
    retentionPeriod:"10년", disclosure:"공개", keywords:["시설","건물","보수","유지","관리","청사"] },

  // 기록관리
  { code:"B01-01", name:"기록물이관", majorFunction:"기록관리", mediumFunction:"이관",
    retentionPeriod:"30년", disclosure:"공개", keywords:["이관","이관목록","이관절차","인수인계","기록물이관"] },
  { code:"B01-02", name:"기록물폐기", majorFunction:"기록관리", mediumFunction:"폐기",
    retentionPeriod:"30년", disclosure:"공개", keywords:["폐기","평가심의","폐기목록","폐기보류","폐기심의"] },
  { code:"B01-03", name:"보존기간책정", majorFunction:"기록관리", mediumFunction:"분류정리",
    retentionPeriod:"준영구", disclosure:"공개", keywords:["보존기간","기준표","단위업무","분류","책정"] },
  { code:"B01-04", name:"기록관리기준표관리", majorFunction:"기록관리", mediumFunction:"분류정리",
    retentionPeriod:"영구", disclosure:"공개", keywords:["기준표","기록관리기준표","업무분류"] },
  { code:"B01-05", name:"기록물정리·편철", majorFunction:"기록관리", mediumFunction:"분류정리",
    retentionPeriod:"5년", disclosure:"공개", keywords:["편철","정리","기록물철","기록물건","분류"] },
  { code:"B01-06", name:"비공개재분류", majorFunction:"기록관리", mediumFunction:"공개관리",
    retentionPeriod:"30년", disclosure:"부분공개", disclosureReason:"비공개대상정보 포함 가능",
    keywords:["비공개","재분류","공개","정보공개","비공개사유","재검토"] },
  { code:"B01-07", name:"시청각기록관리", majorFunction:"기록관리", mediumFunction:"특수기록",
    retentionPeriod:"30년", disclosure:"공개", keywords:["시청각","사진","영상","음성","행정박물"] },

  // 교육·연수
  { code:"C01-01", name:"교육과정운영", majorFunction:"교육연수", mediumFunction:"교육운영",
    retentionPeriod:"10년", disclosure:"공개", keywords:["교육","과정","연수","강의","수업","운영"] },
  { code:"C01-02", name:"교육생관리", majorFunction:"교육연수", mediumFunction:"교육행정",
    retentionPeriod:"5년", disclosure:"비공개", disclosureReason:"개인정보(제9조 제1항 제6호)",
    keywords:["교육생","수강","출석","성적","수료","평가","학생"] },
  { code:"C01-03", name:"교육자료개발", majorFunction:"교육연수", mediumFunction:"교육콘텐츠",
    retentionPeriod:"10년", disclosure:"공개", keywords:["교재","자료","콘텐츠","교육자료","개발","제작"] },
  { code:"C01-04", name:"교육평가", majorFunction:"교육연수", mediumFunction:"교육운영",
    retentionPeriod:"5년", disclosure:"부분공개", disclosureReason:"개인 평가결과 비공개",
    keywords:["시험","평가","만족도","설문","피드백","결과"] },

  // 정보화
  { code:"D01-01", name:"정보시스템운영", majorFunction:"정보화", mediumFunction:"시스템운영",
    retentionPeriod:"10년", disclosure:"비공개", disclosureReason:"보안(제9조 제1항 제5호)",
    keywords:["시스템","서버","운영","장애","모니터링","인프라","IT"] },
  { code:"D01-02", name:"소프트웨어개발", majorFunction:"정보화", mediumFunction:"개발",
    retentionPeriod:"10년", disclosure:"비공개", disclosureReason:"보안(제9조 제1항 제5호)",
    keywords:["개발","프로그램","소프트웨어","코드","배포","업데이트"] },
  { code:"D01-03", name:"정보보안", majorFunction:"정보화", mediumFunction:"보안",
    retentionPeriod:"준영구", disclosure:"비공개", disclosureReason:"보안(제9조 제1항 제5호)",
    keywords:["보안","암호","인증","접근제어","해킹","취약점","방화벽"] },

  // 정책·기획
  { code:"E01-01", name:"정책수립", majorFunction:"정책기획", mediumFunction:"정책",
    retentionPeriod:"영구", disclosure:"공개", keywords:["정책","계획","전략","비전","중장기","로드맵"] },
  { code:"E01-02", name:"법규제개정", majorFunction:"정책기획", mediumFunction:"법규",
    retentionPeriod:"영구", disclosure:"공개", keywords:["법","규정","개정","제정","법령","시행령","규칙"] },
  { code:"E01-03", name:"국제협력", majorFunction:"정책기획", mediumFunction:"대외협력",
    retentionPeriod:"30년", disclosure:"부분공개", disclosureReason:"외교관계(제9조 제1항 제2호)",
    keywords:["국제","협력","MOU","해외","외국","교류","ICA"] },

  // 감사·민원
  { code:"F01-01", name:"감사", majorFunction:"감사민원", mediumFunction:"감사",
    retentionPeriod:"10년", disclosure:"비공개", disclosureReason:"감사진행중(제9조 제1항 제5호)",
    keywords:["감사","점검","조사","시정","감사결과","지적사항"] },
  { code:"F01-02", name:"민원처리", majorFunction:"감사민원", mediumFunction:"민원",
    retentionPeriod:"5년", disclosure:"부분공개", disclosureReason:"개인정보 포함 가능",
    keywords:["민원","청구","신청","요청","답변","회신","정보공개"] },
];

// ── 키워드 기반 분류 추천 ──
interface ClassificationResult {
  inputText: string;
  recommendations: Array<{
    rank: number;
    businessFunction: BusinessFunction;
    score: number;
    matchedKeywords: string[];
  }>;
  suggestedRetention: string;
  suggestedDisclosure: string;
  confidence: "높음" | "보통" | "낮음";
}

export function classifyDocument(text: string): ClassificationResult {
  const normalized = text.toLowerCase().replace(/[^\w\sㄱ-ㅎㅏ-ㅣ가-힣]/g, "");
  const words = new Set(normalized.split(/\s+/));

  const scores = BUSINESS_FUNCTIONS.map(bf => {
    const matched = bf.keywords.filter(kw => {
      for (const w of words) {
        if (w.includes(kw) || kw.includes(w)) return true;
      }
      return false;
    });
    // 가중치: 정확매칭 2점, 부분매칭 1점
    const score = matched.length * 2 + (matched.length > 0 ? 1 : 0);
    return { businessFunction: bf, score, matchedKeywords: matched };
  })
  .filter(s => s.score > 0)
  .sort((a, b) => b.score - a.score);

  const top3 = scores.slice(0, 3).map((s, i) => ({ rank: i + 1, ...s }));

  // 신뢰도 판단
  let confidence: "높음" | "보통" | "낮음";
  if (top3.length === 0) confidence = "낮음";
  else if (top3[0].score >= 6) confidence = "높음";
  else if (top3[0].score >= 3) confidence = "보통";
  else confidence = "낮음";

  return {
    inputText: text.slice(0, 100) + (text.length > 100 ? "..." : ""),
    recommendations: top3,
    suggestedRetention: top3[0]?.businessFunction.retentionPeriod || "미정",
    suggestedDisclosure: top3[0]?.businessFunction.disclosure || "미정",
    confidence,
  };
}

// ── 포맷팅 ──
export function formatClassification(result: ClassificationResult): string {
  let text = `🗂️ **기록물 분류 추천 결과**\n`;
  text += `신뢰도: ${result.confidence === "높음" ? "🟢" : result.confidence === "보통" ? "🟡" : "🔴"} ${result.confidence}\n\n`;

  if (result.recommendations.length === 0) {
    text += "⚠️ 매칭되는 단위업무를 찾을 수 없습니다.\n";
    text += "문서 내용에 업무 관련 키워드를 포함하여 다시 시도해주세요.\n";
    return text;
  }

  for (const rec of result.recommendations) {
    const bf = rec.businessFunction;
    text += `**${rec.rank}순위: [${bf.code}] ${bf.name}**\n`;
    text += `  📁 ${bf.majorFunction} > ${bf.mediumFunction}\n`;
    text += `  ⏱️ 보존기간: ${bf.retentionPeriod}\n`;
    text += `  👁️ 공개여부: ${bf.disclosure}`;
    if (bf.disclosureReason) text += ` (${bf.disclosureReason})`;
    text += `\n  🔑 매칭 키워드: ${rec.matchedKeywords.join(", ")}\n`;
    text += `  📊 점수: ${rec.score}점\n\n`;
  }

  text += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  text += `💡 **추천 보존기간**: ${result.suggestedRetention}\n`;
  text += `💡 **추천 공개여부**: ${result.suggestedDisclosure}\n`;
  text += `\n⚠️ 최종 분류는 기록관리기준표(시행령 제25조)에 따라 결정하세요.`;

  return text;
}

// ── 단위업무 목록 ──
export function listBusinessFunctions(): string {
  let text = `📋 **단위업무 분류 체계** (${BUSINESS_FUNCTIONS.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let currentMajor = "";
  for (const bf of BUSINESS_FUNCTIONS) {
    if (bf.majorFunction !== currentMajor) {
      currentMajor = bf.majorFunction;
      text += `\n**📂 ${currentMajor}**\n`;
    }
    text += `  [${bf.code}] ${bf.name} — ${bf.retentionPeriod} / ${bf.disclosure}\n`;
  }
  return text;
}

export function getClassificationStats() {
  const byMajor: Record<string, number> = {};
  for (const bf of BUSINESS_FUNCTIONS) {
    byMajor[bf.majorFunction] = (byMajor[bf.majorFunction] || 0) + 1;
  }
  return { total: BUSINESS_FUNCTIONS.length, byMajorFunction: byMajor };
}

logger.info(MOD, `분류 엔진 로드: ${BUSINESS_FUNCTIONS.length}개 단위업무`);
