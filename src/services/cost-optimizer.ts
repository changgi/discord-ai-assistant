// src/services/cost-optimizer.ts
// Claude API 비용 최적화 — 3단계 라우팅
// Level 0: 로컬 직접 응답 (API 호출 0원)
// Level 1: Haiku 모델 (저비용)
// Level 2: Sonnet 모델 (고비용, 복잡한 질문만)

import { searchLaw, getArticle, getByCategory } from "./law-vector-db";
import { generateQuiz, formatQuiz } from "./quiz-service";
import { lookupCache, cacheResponse } from "./smart-cache";
import { logger } from "../utils/logger";

const MOD = "CostOpt";

export interface RoutingDecision {
  level: 0 | 1 | 2;
  model: "local" | "claude-haiku-4-5-20251001" | "claude-sonnet-4-5-20250929";
  reason: string;
  localResponse?: string;  // level 0일 때만
}

// 토큰 사용량 추적
let tokenUsage = {
  haiku: { input: 0, output: 0, calls: 0 },
  sonnet: { input: 0, output: 0, calls: 0 },
  local: { calls: 0 },
  saved: { calls: 0, estimatedTokens: 0 },
};

const TOKEN_USAGE_PATH = require("path").join(process.cwd(), "data", "token-usage.json");

export function initCostOptimizer() {
  try {
    const fs = require("fs");
    if (fs.existsSync(TOKEN_USAGE_PATH)) {
      tokenUsage = JSON.parse(fs.readFileSync(TOKEN_USAGE_PATH, "utf-8"));
    }
  } catch { /* 초기화 */ }
}

function saveUsage() {
  try {
    const fs = require("fs");
    const dir = require("path").dirname(TOKEN_USAGE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(TOKEN_USAGE_PATH, JSON.stringify(tokenUsage, null, 2));
  } catch { /* non-critical */ }
}

// ── 라우팅 결정 ──
export function routeQuery(query: string): RoutingDecision {
  const q = query.trim();

  // ── Level 0: 로컬 직접 응답 (API 호출 없음) ──

  // 1) 조항 직접 조회: "제26조", "제26조 알려줘"
  const articleMatch = q.match(/제(\d+)조/);
  if (articleMatch && q.length < 30) {
    const article = getArticle(`제${articleMatch[1]}조`);
    if (article) {
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 500;
      saveUsage();
      return {
        level: 0, model: "local", reason: "조항 직접 조회",
        localResponse: `📖 **${article.source} ${article.article}**\n\n${article.content}\n\n🏷️ 키워드: ${article.keywords.join(", ")}`,
      };
    }
  }

  // 2) 카테고리 질문: "이관 관련 조항", "폐기 조항 목록"
  const catKeywords = ["이관", "폐기", "생산", "공개", "보존기간"];
  const catMatch = catKeywords.find(kw => q.includes(kw) && (q.includes("조항") || q.includes("목록") || q.includes("관련")));
  if (catMatch && q.length < 40) {
    const articles = getByCategory(catMatch);
    if (articles.length > 0) {
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 800;
      saveUsage();
      const list = articles.map(a => `• ${a.source} ${a.article}: ${a.content.slice(0, 60)}...`).join("\n");
      return {
        level: 0, model: "local", reason: `카테고리 조회: ${catMatch}`,
        localResponse: `📚 **'${catMatch}' 관련 조항 (${articles.length}건)**\n\n${list}`,
      };
    }
  }

  // 3) 퀴즈 요청: "퀴즈", "문제 내줘"
  if (q.includes("퀴즈") || q.includes("문제") || q.includes("테스트")) {
    const cat = catKeywords.find(kw => q.includes(kw));
    const questions = generateQuiz({ count: 5, category: cat, type: "mixed" });
    tokenUsage.local.calls++;
    tokenUsage.saved.calls++;
    tokenUsage.saved.estimatedTokens += 1500;
    saveUsage();
    return {
      level: 0, model: "local", reason: "퀴즈 생성",
      localResponse: formatQuiz(questions),
    };
  }

  // 4) 시스템 상태: "상태", "헬스체크"
  if (q.includes("상태") && q.length < 20) {
    tokenUsage.local.calls++;
    tokenUsage.saved.calls++;
    tokenUsage.saved.estimatedTokens += 200;
    saveUsage();
    return {
      level: 0, model: "local", reason: "시스템 상태",
      localResponse: `✅ 기록이 AI 비서 v5.0 정상 운영 중\n📊 법령 68조항 | 도구 17개 | 에이전트 5개`,
    };
  }

  // 5) 체크리스트: "이번 달 할 일", "업무 체크리스트"
  if (q.includes("체크리스트") || q.includes("할 일") || q.includes("업무 목록")) {
    try {
      const { getMonthlyChecklist, getQuarterlyChecklist } = require("./checklist-service");
      const result = q.includes("분기") ? getQuarterlyChecklist() : getMonthlyChecklist();
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 1000;
      saveUsage();
      return { level: 0, model: "local", reason: "체크리스트 생성", localResponse: result };
    } catch { /* fallthrough */ }
  }

  // 6) 이관 기한 계산: "2018년 5년 보존 이관", "이관 계산"
  const transferMatch = q.match(/(\d{4})년.*?(1년|3년|5년|10년|30년|영구|준영구)/);
  if (transferMatch || (q.includes("이관") && q.includes("계산"))) {
    if (transferMatch) {
      try {
        const { calculateTransfer, formatTransferResult } = require("./transfer-calculator");
        const result = calculateTransfer(parseInt(transferMatch[1]), transferMatch[2]);
        tokenUsage.local.calls++;
        tokenUsage.saved.calls++;
        tokenUsage.saved.estimatedTokens += 500;
        saveUsage();
        return { level: 0, model: "local", reason: "이관 기한 계산", localResponse: formatTransferResult(result) };
      } catch { /* fallthrough */ }
    }
  }

  // 7) 캐시 히트 → 아래 9번에서 처리
  if (q.includes("절차") || q.includes("단계") || q.includes("프로세스")) {
    try {
      const { findScenario, formatScenario } = require("./scenario-guide");
      const scenario = findScenario(q);
      if (scenario) {
        tokenUsage.local.calls++;
        tokenUsage.saved.calls++;
        tokenUsage.saved.estimatedTokens += 2000;
        saveUsage();
        return { level: 0, model: "local", reason: `시나리오: ${scenario.name}`, localResponse: formatScenario(scenario) };
      }
    } catch { /* fallthrough */ }
  }

  // 6) 보존기간 계산: "2018년 생산 5년 보존"
  const yearMatch = q.match(/(\d{4})년.*?(1년|3년|5년|10년|30년|준영구|영구)/);
  if (yearMatch) {
    try {
      const { calculateTimeline, formatTimeline } = require("./retention-calculator");
      const timeline = calculateTimeline(parseInt(yearMatch[1]), yearMatch[2]);
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 1000;
      saveUsage();
      return { level: 0, model: "local", reason: "보존기간 계산", localResponse: formatTimeline(timeline) };
    } catch { /* fallthrough */ }
  }

  // 7) 교육과정: "교육 목록", "수강"
  if ((q.includes("교육") && (q.includes("목록") || q.includes("과정") || q.includes("수강"))) || q.includes("워크숍")) {
    try {
      const { getCourses, formatCourses } = require("./external-api");
      const courses = getCourses();
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 800;
      saveUsage();
      return { level: 0, model: "local", reason: "교육과정 조회", localResponse: formatCourses(courses) };
    } catch { /* fallthrough */ }
  }

  // 8) 크로스레퍼런스: "참조 관계", "관련 법령"
  if (q.includes("참조") || q.includes("크로스") || (q.includes("관련") && q.includes("법령"))) {
    try {
      const { getCrossReferences, formatCrossReferences } = require("./standards-validator");
      const refs = getCrossReferences();
      tokenUsage.local.calls++;
      tokenUsage.saved.calls++;
      tokenUsage.saved.estimatedTokens += 1200;
      saveUsage();
      return { level: 0, model: "local", reason: "법령 참조 관계", localResponse: formatCrossReferences(refs) };
    } catch { /* fallthrough */ }
  }

  // 9) 캐시 히트
  const cache = lookupCache(q);
  if (cache.hit && cache.response) {
    tokenUsage.saved.calls++;
    tokenUsage.saved.estimatedTokens += Math.round(cache.response.length * 0.5);
    saveUsage();
    return {
      level: 0, model: "local", reason: "캐시 히트",
      localResponse: cache.response,
    };
  }

  // ── Level 1: Haiku (단순 질문) ──
  // 인사말, 단순 설명, 용어 정의
  const simplePatterns = [
    /^(안녕|반가|고마|감사|도움말|사용법|어떻게)/,
    /^.{0,20}(뜻|의미|정의|개념|차이)/,
    /^.{0,20}(누구|어디|언제|몇)/,
  ];
  if (q.length < 50 || simplePatterns.some(p => p.test(q))) {
    return { level: 1, model: "claude-haiku-4-5-20251001", reason: "단순 질문 → Haiku" };
  }

  // ── Level 2: Sonnet (복잡한 질문) ──
  return { level: 2, model: "claude-sonnet-4-5-20250929", reason: "복합 분석 → Sonnet" };
}

// API 응답 후 토큰 사용량 기록
export function recordTokenUsage(model: string, inputTokens: number, outputTokens: number) {
  if (model.includes("haiku")) {
    tokenUsage.haiku.input += inputTokens;
    tokenUsage.haiku.output += outputTokens;
    tokenUsage.haiku.calls++;
  } else {
    tokenUsage.sonnet.input += inputTokens;
    tokenUsage.sonnet.output += outputTokens;
    tokenUsage.sonnet.calls++;
  }
  saveUsage();
}

// 비용 통계
export function getCostStats() {
  // 가격: Sonnet $3/$15 per 1M tokens, Haiku $0.25/$1.25 per 1M tokens
  const sonnetCost = (tokenUsage.sonnet.input * 3 + tokenUsage.sonnet.output * 15) / 1_000_000;
  const haikuCost = (tokenUsage.haiku.input * 0.25 + tokenUsage.haiku.output * 1.25) / 1_000_000;
  const savedCost = (tokenUsage.saved.estimatedTokens * 3) / 1_000_000; // Sonnet 가격 기준 절약

  return {
    sonnet: { ...tokenUsage.sonnet, cost: `$${sonnetCost.toFixed(4)}` },
    haiku: { ...tokenUsage.haiku, cost: `$${haikuCost.toFixed(4)}` },
    local: tokenUsage.local,
    saved: { ...tokenUsage.saved, estimatedSaved: `$${savedCost.toFixed(4)}` },
    totalCost: `$${(sonnetCost + haikuCost).toFixed(4)}`,
    totalSaved: `$${savedCost.toFixed(4)}`,
    efficiency: tokenUsage.saved.calls + tokenUsage.local.calls > 0
      ? `${((tokenUsage.saved.calls + tokenUsage.local.calls) / 
          (tokenUsage.saved.calls + tokenUsage.local.calls + tokenUsage.sonnet.calls + tokenUsage.haiku.calls) * 100).toFixed(1)}% 로컬 처리`
      : "0%",
  };
}
