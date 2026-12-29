// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/flashcard-service.ts
// 기록관리 용어 플래시카드 — 암기용 학습 카드 시스템

import { logger } from "../utils/logger";

const MOD = "Flashcard";

interface Flashcard {
  id: string;
  front: string;    // 질문/용어
  back: string;     // 답변/정의
  category: string;
  difficulty: "쉬움" | "보통" | "어려움";
  hint?: string;
}

const FLASHCARDS: Flashcard[] = [
  // 핵심 개념
  { id:"FC01", front:"기록물의 4대 속성", back:"진본성(Authenticity), 무결성(Integrity), 신뢰성(Reliability), 이용가능성(Usability)", category:"기본", difficulty:"보통" },
  { id:"FC02", front:"출처 원칙 (Principle of Provenance)", back:"기록물을 생산한 조직의 출처를 기준으로 관리하는 원칙", category:"기본", difficulty:"쉬움" },
  { id:"FC03", front:"보존기간 7단계", back:"1년, 3년, 5년, 10년, 30년, 준영구, 영구", category:"보존", difficulty:"쉬움", hint:"법 제19조의2" },
  { id:"FC04", front:"준영구의 의미", back:"해당 기관이 존속하는 동안 보존", category:"보존", difficulty:"보통" },
  { id:"FC05", front:"이관 기한 계산 공식", back:"생산연도 + 보존기간 + 2년(처리과 보유) = 이관 기한", category:"이관", difficulty:"보통", hint:"시행령 제33조" },
  { id:"FC06", front:"폐기 전 통보 기한", back:"영구기록물관리기관에 60일 전 통보", category:"폐기", difficulty:"보통", hint:"시행령 제43조" },
  { id:"FC07", front:"비공개 사유 8가지 (정보공개법 제9조)", back:"①국가안보 ②국방·외교 ③생명·안전 ④수사·재판 ⑤감사·감독 ⑥개인정보 ⑦영업비밀 ⑧의사결정", category:"공개", difficulty:"어려움" },
  { id:"FC08", front:"비공개 재분류 주기", back:"생산 후 5년마다", category:"공개", difficulty:"쉬움" },
  { id:"FC09", front:"생산현황 통보 기한", back:"매년 3월 31일까지", category:"일반", difficulty:"쉬움", hint:"시행령 제34조" },
  { id:"FC10", front:"OAIS 모델의 3가지 정보 패키지", back:"SIP(제출), AIP(보존), DIP(배포)", category:"전자기록", difficulty:"보통" },
  { id:"FC11", front:"OAIS 6개 기능 엔티티", back:"입수, 기록저장소, 데이터관리, 관리, 보존계획, 접근", category:"전자기록", difficulty:"어려움" },
  { id:"FC12", front:"장기보존 권장 포맷", back:"PDF/A(문서), TIFF(이미지), XML(구조화 데이터)", category:"전자기록", difficulty:"보통" },
  { id:"FC13", front:"ISO 15489", back:"기록관리 일반 원칙 국제 표준", category:"표준", difficulty:"쉬움" },
  { id:"FC14", front:"ISAD(G)", back:"국제 기록물 기술(Description) 표준 — 26개 요소, 7개 영역", category:"표준", difficulty:"보통" },
  { id:"FC15", front:"PREMIS", back:"디지털 보존 메타데이터 표준 — 5개 핵심 엔티티", category:"표준", difficulty:"보통" },
  { id:"FC16", front:"비밀기록물 3등급", back:"I급(극비), II급(비밀), III급(대외비)", category:"보안", difficulty:"쉬움", hint:"법 제32조" },
  { id:"FC17", front:"기록관리기준표", back:"업무별 보존기간·방법·비공개 여부를 규정한 표", category:"일반", difficulty:"쉬움", hint:"시행령 제25조" },
  { id:"FC18", front:"전문요원 자격", back:"기록관리학/문헌정보학 석사 이상, 또는 학사+실무2년", category:"일반", difficulty:"보통", hint:"법 제41조" },
  { id:"FC19", front:"정보공개 결정 기한", back:"청구일로부터 10일 이내", category:"공개", difficulty:"보통", hint:"정보공개법 제11조" },
  { id:"FC20", front:"셸렌베르크의 가치 이론", back:"1차적 가치(행정/법적/재정) + 2차적 가치(증거적/정보적)", category:"기본", difficulty:"어려움" },
];

export function getFlashcards(options?: { category?: string; difficulty?: string; count?: number }): Flashcard[] {
  let pool = [...FLASHCARDS];
  if (options?.category) pool = pool.filter(f => f.category === options.category);
  if (options?.difficulty) pool = pool.filter(f => f.difficulty === options.difficulty);
  // 셔플
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
  return pool.slice(0, options?.count || 10);
}

export function formatFlashcard(card: Flashcard, showBack: boolean = false): string {
  const icon = card.difficulty === "쉬움" ? "🟢" : card.difficulty === "보통" ? "🟡" : "🔴";
  let text = `🃏 **플래시카드** [${card.category}/${icon}${card.difficulty}]\n\n`;
  text += `❓ **${card.front}**\n`;
  if (showBack) {
    text += `\n✅ ${card.back}`;
    if (card.hint) text += `\n💡 힌트: ${card.hint}`;
  } else {
    text += `\n(답변을 생각한 후 확인하세요)`;
  }
  return text;
}

export function getFlashcardStats() {
  const cats: Record<string, number> = {};
  for (const f of FLASHCARDS) cats[f.category] = (cats[f.category] || 0) + 1;
  return { total: FLASHCARDS.length, byCategory: cats };
}

logger.info(MOD, `플래시카드: ${FLASHCARDS.length}장`);
