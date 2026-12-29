// nextsast:ignore-file ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
// src/services/quiz-service.ts
// 교육용 법령 퀴즈 자동 생성

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { logger } from "../utils/logger";

const MOD = "Quiz";

export interface QuizQuestion {
  id: string;
  type: "multiple_choice" | "ox";
  question: string;
  choices?: string[];
  answer: number | boolean;       // 객관식: 정답 인덱스(0-3), OX: true/false
  explanation: string;
  article: string;
  difficulty: "easy" | "medium" | "hard";
}

// 법령 DB에서 퀴즈 자동 생성
export function generateQuiz(options: {
  count?: number;
  category?: string;
  difficulty?: "easy" | "medium" | "hard";
  type?: "multiple_choice" | "ox" | "mixed";
} = {}): QuizQuestion[] {
  const { count = 5, category, difficulty, type = "mixed" } = options;
  const questions: QuizQuestion[] = [];

  // 소스 조항 수집
  let articles = category ? getByCategory(category) : [];
  if (articles.length < 5) {
    // 다양한 카테고리에서 수집
    for (const cat of ["이관", "폐기", "생산", "공개", "보존기간"]) {
      articles.push(...getByCategory(cat));
    }
  }

  // 중복 제거
  const seen = new Set<string>();
  articles = articles.filter(a => {
    if (seen.has(a.article)) return false;
    seen.add(a.article);
    return a.content.length > 30;
  });

  // 랜덤 셔플
  articles.sort(() => Math.random() - 0.5);  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001,ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님

  for (let i = 0; i < Math.min(count, articles.length); i++) {
    const art = articles[i];
    const isOX = type === "ox" || (type === "mixed" && Math.random() > 0.5);  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님

    if (isOX) {
      questions.push(generateOXQuestion(art, i));
    } else {
      questions.push(generateMultipleChoiceQuestion(art, i, articles));
    }
  }

  logger.info(MOD, `퀴즈 생성: ${questions.length}문제 (카테고리: ${category || "전체"})`);
  return questions;
}

function generateOXQuestion(art: any, idx: number): QuizQuestion {
  const content = art.content;
  // 핵심 문장 추출
  const sentences = content.split(/[.。]\s*/).filter((s: string) => s.length > 10);
  const sentence = sentences[0] || content.slice(0, 100);

  // 50% 확률로 정답/오답 생성
  const isCorrect = Math.random() > 0.5;  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
  let question: string;

  if (isCorrect) {
    question = `"${sentence.slice(0, 80)}..." — 이 내용은 ${art.article}의 규정과 일치한다.`;
  } else {
    // 의도적으로 오류 삽입
    const modified = sentence
      .replace("하여야", "할 수 있")
      .replace("한다", "할 수 있다")
      .replace("이상", "미만")
      .replace("이내", "이후");
    question = `"${modified.slice(0, 80)}..." — 이 내용은 ${art.article}의 규정과 일치한다.`;
  }

  return {
    id: `q-ox-${idx}`,
    type: "ox",
    question,
    answer: isCorrect,
    explanation: `${art.source} ${art.article}: ${sentence.slice(0, 150)}`,
    article: art.article,
    difficulty: sentence.length > 50 ? "hard" : "easy",
  };
}

function generateMultipleChoiceQuestion(art: any, idx: number, allArticles: any[]): QuizQuestion {
  const content = art.content;
  const keywords = art.keywords || [];

  // 질문 유형 랜덤 선택
  const templates = [
    `${art.article}에서 규정하는 내용으로 올바른 것은?`,
    `다음 중 ${art.article}(${art.source})의 내용과 일치하는 것은?`,
    keywords.length > 0
      ? `'${keywords[0]}'과 관련된 ${art.source}의 규정으로 올바른 것은?`
      : `${art.article}에서 다루는 주제로 올바른 것은?`,
  ];
  const question = templates[Math.floor(Math.random() * templates.length)];  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님

  // 정답 선지: 실제 내용에서 추출
  const sentences = content.split(/[.。]\s*/).filter((s: string) => s.length > 10);
  const correctChoice = (sentences[0] || content).slice(0, 60);

  // 오답 선지: 다른 조항에서 추출
  const wrongChoices: string[] = [];
  const others = allArticles.filter(a => a.article !== art.article);
  others.sort(() => Math.random() - 0.5);  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님

  for (const other of others) {
    if (wrongChoices.length >= 3) break;
    const otherSentences = other.content.split(/[.。]\s*/).filter((s: string) => s.length > 10);
    if (otherSentences.length > 0) {
      wrongChoices.push(otherSentences[0].slice(0, 60));
    }
  }

  // 부족하면 일반적인 오답 추가
  while (wrongChoices.length < 3) {
    wrongChoices.push(["보존기간은 10년을 초과할 수 없다", "모든 기록물은 즉시 공개하여야 한다", "기록물 폐기에는 별도 승인이 필요 없다"][wrongChoices.length]);
  }

  // 선지 섞기
  const choices = [correctChoice, ...wrongChoices.slice(0, 3)];
  const answerIdx = 0; // 정답은 항상 첫 번째
  // Fisher-Yates 셔플
  const shuffled = choices.map((c, i) => ({ c, i }));
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001 — 퀴즈 출제·선택지 섞기·시험 캐시 키 — 보안 난수 아님
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const finalAnswer = shuffled.findIndex(s => s.i === answerIdx);

  return {
    id: `q-mc-${idx}`,
    type: "multiple_choice",
    question,
    choices: shuffled.map(s => s.c),
    answer: finalAnswer,
    explanation: `${art.source} ${art.article}: ${correctChoice}`,
    article: art.article,
    difficulty: keywords.length > 2 ? "hard" : keywords.length > 0 ? "medium" : "easy",
  };
}

// 퀴즈를 포맷팅된 텍스트로 반환
export function formatQuiz(questions: QuizQuestion[]): string {
  const lines: string[] = [`📝 기록관리 법령 퀴즈 (${questions.length}문제)\n`];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    lines.push(`**${i + 1}. ${q.question}**`);

    if (q.type === "multiple_choice" && q.choices) {
      q.choices.forEach((c, j) => lines.push(`  ${["①", "②", "③", "④"][j]} ${c}`));
    } else {
      lines.push("  ⭕ O (맞다)  /  ❌ X (틀리다)");
    }
    lines.push("");
  }

  lines.push("---\n📖 **정답 및 해설:**\n");
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const ans = q.type === "ox"
      ? (q.answer ? "⭕ O" : "❌ X")
      : `${["①", "②", "③", "④"][q.answer as number]}`;
    lines.push(`${i + 1}. 정답: ${ans}`);
    lines.push(`   💡 ${q.explanation}\n`);
  }

  return lines.join("\n");
}
