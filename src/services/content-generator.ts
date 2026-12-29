// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/content-generator.ts
// 교육 콘텐츠 자동 생성 — 카드뉴스, 핵심 요약 카드, 학습 플래시카드

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "ContentGen";

// ═══════════════════════════════════════
// 1. 핵심 요약 카드
// ═══════════════════════════════════════
export interface SummaryCard {
  title: string;
  emoji: string;
  keyPoints: string[];
  legalBasis: string;
  tip: string;
  difficulty: "입문" | "중급" | "심화";
}

export function generateSummaryCards(topic: string, count = 5): SummaryCard[] {
  const results = searchLaw(topic, count * 2);
  const cards: SummaryCard[] = [];

  const emojiMap: Record<string, string> = {
    "이관": "📦", "폐기": "🗑️", "보존": "💾", "생산": "📝",
    "공개": "🔓", "보안": "🔒", "교육": "🎓", "전자": "💻",
  };

  for (const result of results.slice(0, count)) {
    const emoji = Object.entries(emojiMap).find(([k]) =>
      result.keywords.some(kw => kw.includes(k))
    )?.[1] || "📋";

    // 핵심 포인트 추출 (문장 단위)
    const sentences = result.content
      .split(/[.。]/)
      .map(s => s.trim())
      .filter(s => s.length > 10 && s.length < 100);

    cards.push({
      title: `${result.source} ${result.article}`,
      emoji,
      keyPoints: sentences.slice(0, 3),
      legalBasis: `${result.source} ${result.article}`,
      tip: `키워드: ${result.keywords.slice(0, 3).join(", ")}`,
      difficulty: result.content.length > 300 ? "심화" : result.content.length > 150 ? "중급" : "입문",
    });
  }

  return cards;
}

export function formatSummaryCards(cards: SummaryCard[]): string {
  return cards.map((card, i) => [
    `┌─────────────────────────────┐`,
    `│ ${card.emoji} ${card.title.padEnd(25)}│`,
    `│ 난이도: ${card.difficulty.padEnd(23)}│`,
    `├─────────────────────────────┤`,
    ...card.keyPoints.map(p => `│ • ${p.slice(0, 26).padEnd(26)}│`),
    `├─────────────────────────────┤`,
    `│ 📎 ${card.legalBasis.padEnd(25)}│`,
    `│ 💡 ${card.tip.slice(0, 25).padEnd(25)}│`,
    `└─────────────────────────────┘`,
  ].join("\n")).join("\n\n");
}

// ═══════════════════════════════════════
// 2. 학습 플래시카드
// ═══════════════════════════════════════
export interface FlashCard {
  front: string;    // 질문
  back: string;     // 답변
  category: string;
  source: string;
  difficulty: 1 | 2 | 3;
}

export function generateFlashCards(category?: string, count = 10): FlashCard[] {
  const articles = category ? getByCategory(category) : searchLaw("기록관리", 20);
  const cards: FlashCard[] = [];

  for (const art of articles.slice(0, count)) {
    // 질문 생성 전략: 키워드 기반
    const questionTypes = [
      { q: `${art.article}의 핵심 내용은?`, difficulty: 1 as const },
      { q: `'${art.keywords[0]}'와 관련된 법적 근거는?`, difficulty: 2 as const },
      { q: `${art.source} ${art.article}에서 규정하는 의무사항은?`, difficulty: 3 as const },
    ];

    const qType = questionTypes[Math.floor(Math.random() * questionTypes.length)];  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님

    cards.push({
      front: qType.q,
      back: art.content.length > 200 ? art.content.slice(0, 200) + "..." : art.content,
      category: art.keywords[0] || "일반",
      source: `${art.source} ${art.article}`,
      difficulty: qType.difficulty,
    });
  }

  return cards;
}

export function formatFlashCards(cards: FlashCard[]): string {
  const diffEmoji = { 1: "🟢", 2: "🟡", 3: "🔴" };
  return cards.map((card, i) => [
    `━━━ 카드 ${i + 1} ${diffEmoji[card.difficulty]} ━━━`,
    `❓ ${card.front}`,
    ``,
    `💡 ${card.back}`,
    `📎 출처: ${card.source}`,
  ].join("\n")).join("\n\n");
}

// ═══════════════════════════════════════
// 3. 교육 시나리오 생성기
// ═══════════════════════════════════════
export interface Scenario {
  title: string;
  situation: string;
  question: string;
  hints: string[];
  answer: string;
  relatedArticles: string[];
}

export function generateScenario(topic: string): Scenario {
  const results = searchLaw(topic, 3);
  if (results.length === 0) {
    return {
      title: "기본 시나리오", situation: "기록관리 업무 중 질문이 발생했습니다.",
      question: `${topic}에 대해 설명해주세요.`,
      hints: ["관련 법령을 확인하세요"], answer: "법령 DB에서 관련 조항을 찾을 수 없습니다.",
      relatedArticles: [],
    };
  }

  const primary = results[0];
  const situations: string[] = [
    `당신은 ${Math.floor(Math.random() * 5 + 1)}년차 기록물관리 담당자입니다.`,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
    `새로 부임한 기록관리 전문요원으로서 첫 업무를 시작합니다.`,
    `기관의 기록관리기준표를 갱신하는 업무를 맡았습니다.`,
    `감사 대비 기록물 관리 현황을 점검하고 있습니다.`,
  ];

  return {
    title: `${primary.keywords[0]} 실무 시나리오`,
    situation: situations[Math.floor(Math.random() * situations.length)] +  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
      ` ${primary.keywords.join(", ")}와 관련된 업무가 발생했습니다.`,
    question: `${primary.source} ${primary.article}에 근거하여, 이 상황에서 어떤 절차를 따라야 할까요?`,
    hints: [
      `💡 ${primary.source}를 참고하세요`,
      `💡 키워드: ${primary.keywords.join(", ")}`,
      results.length > 1 ? `💡 관련 조항: ${results[1].article}도 확인해보세요` : "",
    ].filter(Boolean),
    answer: primary.content,
    relatedArticles: results.map(r => `${r.source} ${r.article}`),
  };
}
