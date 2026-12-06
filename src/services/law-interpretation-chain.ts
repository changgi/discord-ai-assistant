// src/services/law-interpretation-chain.ts
// 법령 해석 체인 — 관련 조항 자동 연쇄 검색 + 교차참조 + 종합 해석

import { logger } from "../utils/logger";

const MOD = "LawChain";

interface ChainLink {
  article: string;
  source: string;
  content: string;
  relationship: "직접근거" | "위임규정" | "상위규정" | "보충규정" | "참조";
  depth: number;
}

interface InterpretationResult {
  query: string;
  chain: ChainLink[];
  summary: string;
  legalBasis: string[];
  relatedTopics: string[];
}

// ── 법령 해석 체인 매핑 (핵심 주제별) ──
const INTERPRETATION_CHAINS: Record<string, ChainLink[]> = {
  "이관": [
    { article: "제19조", source: "법률", content: "기록물의 이관에 관한 기본 원칙. 처리과는 기록관으로, 기록관은 영구기록물관리기관으로 이관", relationship: "직접근거", depth: 0 },
    { article: "제33조", source: "시행령", content: "이관 시기와 절차. 보존기간 기산일로부터 2년 이내 기록관으로 이관", relationship: "위임규정", depth: 1 },
    { article: "제34조", source: "시행령", content: "생산현황 통보. 매년 3월 말까지 전년도 생산현황을 통보", relationship: "보충규정", depth: 1 },
    { article: "제29조", source: "전자정부법", content: "전자문서의 이관. 전자적 방법에 의한 기록물 이관 절차", relationship: "참조", depth: 2 },
  ],
  "폐기": [
    { article: "제27조", source: "법률", content: "기록물의 폐기. 보존기간 만료 기록물의 폐기 절차", relationship: "직접근거", depth: 0 },
    { article: "제27조 제1항", source: "법률", content: "기록물평가심의회의 심의를 거쳐 폐기", relationship: "직접근거", depth: 0 },
    { article: "제43조", source: "시행령", content: "폐기 절차 상세. 폐기 예정 목록 작성, 60일 전 통보", relationship: "위임규정", depth: 1 },
    { article: "제21조", source: "개인정보보호법", content: "개인정보 파기. 보유기간 경과 시 지체없이 파기", relationship: "참조", depth: 2 },
  ],
  "보존기간": [
    { article: "제19조의2", source: "법률", content: "보존기간의 종류. 1년, 3년, 5년, 10년, 30년, 준영구, 영구", relationship: "직접근거", depth: 0 },
    { article: "제26조", source: "시행령", content: "보존기간 책정 기준. 단위업무별 보존기간 책정", relationship: "위임규정", depth: 1 },
    { article: "제25조", source: "시행령", content: "기록관리기준표. 업무별 보존기간, 보존방법 등 규정", relationship: "보충규정", depth: 1 },
  ],
  "비공개": [
    { article: "제35조", source: "법률", content: "비공개 기록물 관리. 비공개 기록물의 재분류", relationship: "직접근거", depth: 0 },
    { article: "제9조", source: "정보공개법", content: "비공개 대상 정보. 8가지 비공개 사유 규정", relationship: "상위규정", depth: 1 },
    { article: "제7조", source: "정보공개법", content: "사전정보공표. 국민에게 자발적으로 공개하는 정보", relationship: "참조", depth: 2 },
    { article: "제18조", source: "개인정보보호법", content: "개인정보의 처리 제한", relationship: "참조", depth: 2 },
  ],
  "전자기록": [
    { article: "제7조", source: "법률", content: "전자기록물의 관리. 전자적 형태로 생산된 기록물의 관리 원칙", relationship: "직접근거", depth: 0 },
    { article: "제20조", source: "시행령", content: "전자기록물의 보존 포맷. 장기보존에 적합한 포맷으로 변환", relationship: "위임규정", depth: 1 },
    { article: "제29조", source: "전자정부법", content: "전자문서의 효력. 전자문서는 종이문서와 동일한 효력", relationship: "상위규정", depth: 1 },
    { article: "제30조", source: "전자정부법", content: "전자적 업무수행 원칙", relationship: "참조", depth: 2 },
  ],
  "비밀기록": [
    { article: "제32조", source: "법률", content: "비밀기록물의 관리. 비밀 분류된 기록물의 특별 관리", relationship: "직접근거", depth: 0 },
    { article: "제33조", source: "법률", content: "비밀기록물의 이관 특례", relationship: "보충규정", depth: 1 },
  ],
};

// ── 해석 체인 실행 ──
export function interpretLaw(query: string): InterpretationResult {
  // 질문에서 주제 추출
  const topicMap: Record<string, RegExp> = {
    "이관": /이관|인수|인계|옮기/,
    "폐기": /폐기|파기|폐기심의|폐기보류/,
    "보존기간": /보존기간|보존|기간|책정/,
    "비공개": /비공개|공개|재분류|정보공개/,
    "전자기록": /전자기록|전자문서|디지털|전자적/,
    "비밀기록": /비밀|극비|대외비|보안등급/,
  };

  const matchedTopics: string[] = [];
  for (const [topic, pattern] of Object.entries(topicMap)) {
    if (pattern.test(query)) matchedTopics.push(topic);
  }

  if (matchedTopics.length === 0) matchedTopics.push("이관"); // 기본값

  // 체인 수집
  const allChains: ChainLink[] = [];
  const seen = new Set<string>();
  for (const topic of matchedTopics) {
    const chain = INTERPRETATION_CHAINS[topic];
    if (chain) {
      for (const link of chain) {
        const key = `${link.source}-${link.article}`;
        if (!seen.has(key)) {
          allChains.push(link);
          seen.add(key);
        }
      }
    }
  }

  // depth 순 정렬
  allChains.sort((a, b) => a.depth - b.depth);

  // 요약 생성
  const directBasis = allChains.filter(c => c.depth === 0);
  const delegated = allChains.filter(c => c.depth === 1);
  const references = allChains.filter(c => c.depth >= 2);

  let summary = `📚 "${matchedTopics.join(", ")}"에 대한 법령 해석 체인\n\n`;
  summary += `⚖️ 직접 근거 (${directBasis.length}개): ${directBasis.map(c => `${c.source} ${c.article}`).join(", ")}\n`;
  summary += `📋 위임/보충 규정 (${delegated.length}개): ${delegated.map(c => `${c.source} ${c.article}`).join(", ")}\n`;
  summary += `🔗 참조 법령 (${references.length}개): ${references.map(c => `${c.source} ${c.article}`).join(", ")}\n`;

  return {
    query,
    chain: allChains,
    summary,
    legalBasis: allChains.map(c => `${c.source} ${c.article}`),
    relatedTopics: matchedTopics,
  };
}

// ── 포맷팅 ──
export function formatInterpretation(result: InterpretationResult): string {
  let text = result.summary + "\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n";

  for (const link of result.chain) {
    const depthIcon = link.depth === 0 ? "🔴" : link.depth === 1 ? "🟡" : "🔵";
    const indent = "  ".repeat(link.depth);
    text += `${indent}${depthIcon} **${link.source} ${link.article}** [${link.relationship}]\n`;
    text += `${indent}   ${link.content}\n\n`;
  }

  text += `💡 총 ${result.chain.length}개 조항이 연관되어 있습니다.`;
  return text;
}

logger.info(MOD, `법령 해석 체인 로드: ${Object.keys(INTERPRETATION_CHAINS).length}개 주제`);
