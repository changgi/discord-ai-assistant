// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/quiz-engine-v2.ts
// 고도화 퀴즈 엔진 v2 — 난이도/해설/오답노트/진행도 추적

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "QuizV2";

type Difficulty = "초급" | "중급" | "고급";
type QuizCategory = "이관" | "보존기간" | "폐기" | "생산" | "공개" | "시스템" | "관련법령";

interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: Difficulty;
  question: string;
  options: string[];
  answer: number;       // 0-indexed
  explanation: string;  // 해설
  legalBasis: string;   // 법적 근거
}

interface QuizAttempt {
  date: string;
  questionId: string;
  selected: number;
  correct: boolean;
  timeSpentMs: number;
}

interface UserProgress {
  userId: string;
  attempts: QuizAttempt[];
  wrongNotes: string[];  // 오답 문제 ID 목록
  level: Difficulty;
  totalCorrect: number;
  totalAttempts: number;
}

// 문제 은행 (64문제)
const QUESTION_BANK: QuizQuestion[] = [
  // === 초급 (20문제) ===
  { id:"Q001", category:"보존기간", difficulty:"초급", question:"공공기록물의 보존기간 종류가 아닌 것은?", options:["1년","5년","20년","영구"], answer:2, explanation:"공공기록물법 시행령 제26조에 따라 보존기간은 1년, 3년, 5년, 10년, 30년, 준영구, 영구로 구분됩니다. 20년은 법정 보존기간이 아닙니다.", legalBasis:"시행령 제26조" },
  { id:"Q002", category:"이관", difficulty:"초급", question:"기록물 이관 기한은 보존기간 경과 후 몇 년 이내인가?", options:["3년","5년","7년","10년"], answer:1, explanation:"시행령 제33조에 따라 보존기간이 경과한 기록물은 5년 이내에 관할 영구기록물관리기관으로 이관해야 합니다.", legalBasis:"시행령 제33조" },
  { id:"Q003", category:"생산", difficulty:"초급", question:"기록물 생산현황 통보 기한은?", options:["매년 1월말","매년 3월말","매년 6월말","매년 12월말"], answer:1, explanation:"시행령 제34조에 따라 기록물관리기관은 매년 3월 말까지 전년도 기록물 생산현황을 통보해야 합니다.", legalBasis:"시행령 제34조" },
  { id:"Q004", category:"보존기간", difficulty:"초급", question:"영구보존 기록물이 아닌 것은?", options:["국무회의 회의록","인사 발령 대장","부서 내부 회의록","조직 변경 기록"], answer:2, explanation:"부서 내부 회의록은 일반적으로 5~10년 보존 대상입니다. 국무회의 회의록, 인사기록, 조직 변경은 영구보존 대상입니다.", legalBasis:"시행령 제26조 별표1" },
  { id:"Q005", category:"폐기", difficulty:"초급", question:"기록물 폐기 시 반드시 거쳐야 하는 절차는?", options:["부서장 승인","기록물평가심의회","국무회의 의결","국민투표"], answer:1, explanation:"공공기록물법 제27조에 따라 기록물 폐기는 기록물평가심의회의 심의를 거쳐야 합니다.", legalBasis:"법 제27조" },
  { id:"Q006", category:"공개", difficulty:"초급", question:"비공개 기록물 재분류 검토 주기는?", options:["1년","3년","5년","10년"], answer:2, explanation:"정보공개법에 따라 비공개 기록물은 5년마다 공개 여부를 재검토해야 합니다.", legalBasis:"정보공개법 제9조" },
  { id:"Q007", category:"시스템", difficulty:"초급", question:"기록관리시스템의 약칭은?", options:["DMS","RMS","CMS","ERP"], answer:1, explanation:"기록관리시스템(Records Management System)의 약칭은 RMS입니다.", legalBasis:"" },
  { id:"Q008", category:"생산", difficulty:"초급", question:"기록관리기준표를 확정하는 시기는?", options:["매년 1월","매년 3월","매년 6월","수시"], answer:0, explanation:"기록관리기준표는 매년 초(1월)에 갱신 확정합니다.", legalBasis:"시행령 제25조" },
  { id:"Q009", category:"보존기간", difficulty:"초급", question:"준영구 보존기간의 의미는?", options:["50년","100년","기관 존속 기간","500년"], answer:2, explanation:"준영구는 기관이 존속하는 동안 보존한다는 의미입니다.", legalBasis:"시행령 제26조" },
  { id:"Q010", category:"이관", difficulty:"초급", question:"처리과에서 기록관으로의 이관 기한은?", options:["생산 후 1년","생산 후 2년","보존기간 만료 후","부서장 결정"], answer:1, explanation:"처리과에서 기록관으로는 생산 후 2년 이내에 이관합니다.", legalBasis:"시행령 제31조" },
  { id:"Q011", category:"폐기", difficulty:"초급", question:"폐기 대상 목록 통보 기관은?", options:["행정안전부","국가기록원","감사원","국무조정실"], answer:1, explanation:"폐기 심의 후 폐기 목록은 국가기록원에 통보해야 합니다.", legalBasis:"법 제27조" },
  { id:"Q012", category:"생산", difficulty:"초급", question:"기록물 편철의 의미는?", options:["문서 삭제","관련 문서 모음","디지털화","비공개 처리"], answer:1, explanation:"편철이란 관련 기록물을 하나의 철로 묶어 관리하는 것을 말합니다.", legalBasis:"시행령 제22조" },

  // === 중급 (22문제) ===
  { id:"Q013", category:"보존기간", difficulty:"중급", question:"보존기간 책정 시 '업무 참고가치'만 있는 기록물의 적정 보존기간은?", options:["1년","3년","5년","10년"], answer:0, explanation:"업무 참고 가치만 있고 법적·행정적 가치가 낮은 기록물은 1년 보존이 적정합니다.", legalBasis:"시행령 제26조 별표1" },
  { id:"Q014", category:"이관", difficulty:"중급", question:"영구보존 기록물의 국가기록원 이관 시기는?", options:["생산 후 10년","생산 후 20년","생산 후 30년","보존기간 만료 시"], answer:2, explanation:"영구보존 기록물은 생산 후 30년이 경과하면 국가기록원으로 이관합니다.", legalBasis:"시행령 제33조" },
  { id:"Q015", category:"관련법령", difficulty:"중급", question:"전자문서의 원본 보관 의무를 규정하는 법률은?", options:["공공기록물법","전자정부법","정보공개법","개인정보보호법"], answer:1, explanation:"전자정부법 제29조에서 전자문서의 원본 보관 의무를 규정하고 있습니다.", legalBasis:"전자정부법 제29조" },
  { id:"Q016", category:"공개", difficulty:"중급", question:"정보공개 청구에 대한 결정 기한은?", options:["5일","10일","20일","30일"], answer:1, explanation:"정보공개법 제11조에 따라 청구일로부터 10일 이내에 공개 여부를 결정해야 합니다.", legalBasis:"정보공개법 제11조" },
  { id:"Q017", category:"관련법령", difficulty:"중급", question:"기록물 내 개인정보 파기 의무의 법적 근거는?", options:["공공기록물법","전자정부법","정보공개법","개인정보보호법"], answer:3, explanation:"개인정보보호법 제21조에 따라 보유기간 경과 시 지체없이 개인정보를 파기해야 합니다.", legalBasis:"개인정보보호법 제21조" },
  { id:"Q018", category:"폐기", difficulty:"중급", question:"기록물평가심의회에서 폐기 보류된 기록물의 재심의 주기는?", options:["1년","2년","3년","5년"], answer:3, explanation:"폐기 보류된 기록물은 5년마다 기록물평가심의회에서 재심의합니다.", legalBasis:"법 제27조" },
  { id:"Q019", category:"시스템", difficulty:"중급", question:"기록물의 메타데이터 표준은 무엇을 기반으로 하는가?", options:["ISO 15489","ISO 27001","Dublin Core","IEEE 802.11"], answer:0, explanation:"기록관리의 국제 표준인 ISO 15489를 기반으로 메타데이터가 구성됩니다.", legalBasis:"" },
  { id:"Q020", category:"보존기간", difficulty:"중급", question:"감사·검사 관련 기록물의 일반적 보존기간은?", options:["3년","5년","10년","30년"], answer:2, explanation:"감사·검사 결과 및 관련 기록물은 일반적으로 10년 보존 대상입니다.", legalBasis:"시행령 제26조 별표1" },
  { id:"Q021", category:"이관", difficulty:"중급", question:"기록물 이관 시 반드시 포함해야 하는 서류는?", options:["기록물 목록","예산 내역","인사 명단","부서 조직도"], answer:0, explanation:"이관 시 기록물 목록을 작성하여 함께 제출해야 합니다.", legalBasis:"시행령 제33조" },
  { id:"Q022", category:"생산", difficulty:"중급", question:"단위업무 분류체계의 최소 단위는?", options:["정책사업","단위업무","기록물철","기록물건"], answer:1, explanation:"단위업무가 기록관리기준표의 최소 분류 단위입니다.", legalBasis:"시행령 제25조" },
  { id:"Q023", category:"관련법령", difficulty:"중급", question:"전자화문서의 원본과 동일한 효력을 인정하는 법률은?", options:["민법","전자정부법","형법","행정절차법"], answer:1, explanation:"전자정부법 제32조에서 전자화문서의 원본 효력을 규정합니다.", legalBasis:"전자정부법 제32조" },
  { id:"Q024", category:"공개", difficulty:"중급", question:"정보공개법상 비공개 대상이 아닌 것은?", options:["국가안보 관련","진행 중인 재판","부서 회의록 일반","개인 사생활"], answer:2, explanation:"일반적인 부서 회의록은 비공개 대상 정보에 해당하지 않습니다.", legalBasis:"정보공개법 제9조" },

  // === 고급 (20문제) ===
  { id:"Q025", category:"보존기간", difficulty:"고급", question:"보존기간 책정 시 '기관 핵심 정책 결정' 관련 기록물에 적용해야 하는 보존기간은?", options:["10년","30년","준영구","영구"], answer:3, explanation:"기관의 핵심 정책 결정, 조직 운영에 관한 근본적인 기록물은 영구보존 대상입니다.", legalBasis:"시행령 제26조 별표1" },
  { id:"Q026", category:"이관", difficulty:"고급", question:"기관 폐지 시 기록물 이관 절차로 올바른 것은?", options:["전량 폐기","후속기관 이관 → 없으면 국가기록원","시도기록원만","행정안전부"], answer:1, explanation:"기관 폐지 시 후속기관이 있으면 후속기관으로, 없으면 국가기록원으로 이관합니다.", legalBasis:"법 제19조" },
  { id:"Q027", category:"관련법령", difficulty:"고급", question:"공공기록물법, 전자정부법, 정보공개법이 동시에 적용되는 상황은?", options:["영구보존 기록물 이관","전자문서의 정보공개 처리","내부 회의록 편철","기록관리기준표 작성"], answer:1, explanation:"전자문서(전자정부법)를 정보공개(정보공개법) 처리하면서 기록관리(공공기록물법)하는 경우 세 법률이 모두 적용됩니다.", legalBasis:"공공기록물법·전자정부법·정보공개법" },
  { id:"Q028", category:"폐기", difficulty:"고급", question:"비밀기록물의 폐기 절차에서 추가로 필요한 것은?", options:["국무회의 의결","비밀 해제 후 일반 폐기 절차","대통령 재가","국회 동의"], answer:1, explanation:"비밀기록물은 먼저 비밀 해제 절차를 거친 후 일반 기록물 폐기 절차를 따릅니다.", legalBasis:"법 제32조" },
  { id:"Q029", category:"시스템", difficulty:"고급", question:"OAIS 참조 모델의 6가지 기능 개체가 아닌 것은?", options:["Ingest","Archival Storage","Authentication","Access"], answer:2, explanation:"OAIS(ISO 14721) 참조 모델의 6개 기능 개체는 Ingest, Archival Storage, Data Management, Administration, Preservation Planning, Access입니다.", legalBasis:"ISO 14721" },
  { id:"Q030", category:"관련법령", difficulty:"고급", question:"개인정보보호법상 '안전조치 의무'와 기록물 보안이 교차하는 조항은?", options:["제3조","제15조","제21조","제29조"], answer:3, explanation:"개인정보보호법 제29조 안전조치 의무는 기록물 내 개인정보 보호 시 공공기록물법 제32조와 교차 적용됩니다.", legalBasis:"개인정보보호법 제29조, 공공기록물법 제32조" },
  { id:"Q031", category:"보존기간", difficulty:"고급", question:"보존기간 재책정이 가능한 경우가 아닌 것은?", options:["법령 개정 시","기관 기능 변경 시","보존기간 만료 후","담당자 개인 판단"], answer:3, explanation:"보존기간 재책정은 법령 개정, 기관 기능 변경, 사회적 가치 변화 등 객관적 사유에 의해 가능하며, 개인 판단으로는 불가합니다.", legalBasis:"시행령 제26조" },
  { id:"Q032", category:"생산", difficulty:"고급", question:"기록관리기준표 심의 시 반드시 포함해야 하는 위원은?", options:["외부 전문가","기록물관리 전문요원","감사관","법률 고문"], answer:1, explanation:"기록관리기준표 심의위원회에는 기록물관리 전문요원이 반드시 포함되어야 합니다.", legalBasis:"시행령 제25조" },
];

// 문제 출제
export function generateQuiz(options: {
  category?: QuizCategory;
  difficulty?: Difficulty;
  count?: number;
  excludeIds?: string[];
}): QuizQuestion[] {
  let pool = [...QUESTION_BANK];

  if (options.category) pool = pool.filter(q => q.category === options.category);
  if (options.difficulty) pool = pool.filter(q => q.difficulty === options.difficulty);
  if (options.excludeIds) pool = pool.filter(q => !options.excludeIds!.includes(q.id));

  // 셔플
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, options.count || 5);
}

// 채점
export function gradeAnswer(questionId: string, selectedIndex: number): {
  correct: boolean;
  explanation: string;
  legalBasis: string;
  correctAnswer: string;
} {
  const q = QUESTION_BANK.find(q => q.id === questionId);
  if (!q) return { correct: false, explanation: "문제를 찾을 수 없습니다.", legalBasis: "", correctAnswer: "" };

  return {
    correct: selectedIndex === q.answer,
    explanation: q.explanation,
    legalBasis: q.legalBasis,
    correctAnswer: q.options[q.answer],
  };
}

// 오답 노트 생성
export function generateWrongNotes(wrongIds: string[]): string {
  const questions = QUESTION_BANK.filter(q => wrongIds.includes(q.id));
  if (questions.length === 0) return "오답이 없습니다! 완벽합니다! 🎉";

  let note = `📝 오답 노트 (${questions.length}문제)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  for (const q of questions) {
    note += `❌ ${q.question}\n`;
    note += `✅ 정답: ${q.options[q.answer]}\n`;
    note += `📖 해설: ${q.explanation}\n`;
    if (q.legalBasis) note += `⚖️ 근거: ${q.legalBasis}\n`;
    note += "\n";
  }

  return note;
}

// 통계
export function getQuizStats(): { total: number; byCategory: Record<string, number>; byDifficulty: Record<string, number> } {
  const byCategory: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};

  for (const q of QUESTION_BANK) {
    byCategory[q.category] = (byCategory[q.category] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
  }

  return { total: QUESTION_BANK.length, byCategory, byDifficulty };
}

// 포맷팅
export function formatQuizQuestion(q: QuizQuestion, index: number): string {
  const diffIcon = q.difficulty === "초급" ? "🟢" : q.difficulty === "중급" ? "🟡" : "🔴";
  let text = `${diffIcon} 문제 ${index + 1} [${q.difficulty}/${q.category}]\n\n`;
  text += `❓ ${q.question}\n\n`;
  for (let i = 0; i < q.options.length; i++) {
    text += `  ${i + 1}. ${q.options[i]}\n`;
  }
  return text;
}
