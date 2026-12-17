// src/services/feedback-service.ts
// 사용자 피드백 수집 + 자동 프롬프트 개선 루프

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";
import { randomUUID } from "crypto";

const MOD = "Feedback";
const DATA_PATH = path.join(process.cwd(), "data", "feedback.json");

interface FeedbackEntry {
  id: string;
  userId: string;
  channelId: string;
  query: string;
  response: string;
  agentType: string;
  rating: number;        // 1-5
  comment?: string;
  toolsUsed: string[];
  timestamp: string;
}

interface PromptImprovement {
  agentType: string;
  issue: string;
  suggestion: string;
  basedOn: number;       // 피드백 건수
  appliedAt?: string;
}

interface FeedbackDB {
  entries: FeedbackEntry[];
  improvements: PromptImprovement[];
}

let db: FeedbackDB = { entries: [], improvements: [] };

export function initFeedback() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      db = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
      logger.info(MOD, `피드백 로드: ${db.entries.length}건`);
    }
  } catch { /* 초기화 */ }
}

function save() {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(db, null, 2));
}

// 피드백 기록
export function recordFeedback(entry: Omit<FeedbackEntry, "id" | "timestamp">): FeedbackEntry {
  const full: FeedbackEntry = {
    ...entry,
    id: `fb-${Date.now()}-${randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
  };
  db.entries.push(full);
  
  // 메모리 관리 (최대 5000건)
  if (db.entries.length > 5000) {
    db.entries = db.entries.slice(-4000);
  }
  
  save();
  logger.info(MOD, `피드백 기록: ${full.agentType} ⭐${full.rating}`);
  
  // 낮은 평점 감지 → 개선 제안 자동 생성
  if (full.rating <= 2) {
    analyzeAndSuggest(full.agentType);
  }
  
  return full;
}

// 에이전트별 만족도 분석
export function getAgentSatisfaction(days = 30): Record<string, { avg: number; count: number; trend: string }> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const recent = db.entries.filter(e => e.timestamp >= cutoff);
  
  const byAgent: Record<string, number[]> = {};
  for (const e of recent) {
    if (!byAgent[e.agentType]) byAgent[e.agentType] = [];
    byAgent[e.agentType].push(e.rating);
  }
  
  const result: Record<string, { avg: number; count: number; trend: string }> = {};
  for (const [agent, ratings] of Object.entries(byAgent)) {
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    const mid = Math.floor(ratings.length / 2);
    const firstHalf = ratings.slice(0, mid);
    const secondHalf = ratings.slice(mid);
    const firstAvg = firstHalf.length ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length : avg;
    const secondAvg = secondHalf.length ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : avg;
    
    const trend = secondAvg > firstAvg + 0.3 ? "📈 상승" :
                  secondAvg < firstAvg - 0.3 ? "📉 하락" : "➡️ 유지";
    
    result[agent] = { avg: Math.round(avg * 100) / 100, count: ratings.length, trend };
  }
  
  return result;
}

// 낮은 평점 패턴 분석 → 개선 제안
function analyzeAndSuggest(agentType: string) {
  const lowRated = db.entries.filter(e => e.agentType === agentType && e.rating <= 2);
  if (lowRated.length < 3) return; // 최소 3건 이상
  
  // 패턴 분석: 공통 키워드 추출
  const wordFreq: Record<string, number> = {};
  for (const e of lowRated.slice(-10)) {
    const words = e.query.split(/\s+/).filter(w => w.length > 1);
    for (const w of words) {
      wordFreq[w] = (wordFreq[w] || 0) + 1;
    }
  }
  
  const commonWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
  
  // 도구 미사용 패턴
  const noToolCount = lowRated.filter(e => e.toolsUsed.length === 0).length;
  const toolIssue = noToolCount > lowRated.length * 0.5;
  
  const suggestion: PromptImprovement = {
    agentType,
    issue: toolIssue 
      ? `${agentType} 에이전트가 도구를 사용하지 않는 패턴이 감지됨 (${noToolCount}/${lowRated.length}건)`
      : `${agentType} 에이전트 낮은 만족도 패턴: 키워드 [${commonWords.join(", ")}]`,
    suggestion: toolIssue
      ? "프롬프트에 '사용자 질문에 관련 도구를 적극 활용하세요' 지시 추가 권장"
      : `키워드 [${commonWords.join(", ")}] 관련 응답 품질 개선 필요`,
    basedOn: lowRated.length,
  };
  
  // 중복 방지
  if (!db.improvements.some(i => i.agentType === agentType && i.issue === suggestion.issue)) {
    db.improvements.push(suggestion);
    save();
    logger.warn(MOD, `개선 제안 생성: ${suggestion.issue}`);
  }
}

// 개선 제안 목록
export function getImprovements(): PromptImprovement[] {
  return db.improvements;
}

// 개선 적용 표시
export function markImprovementApplied(index: number) {
  if (db.improvements[index]) {
    db.improvements[index].appliedAt = new Date().toISOString();
    save();
  }
}

// 전체 통계
export function getFeedbackStats(): {
  total: number;
  avgRating: number;
  byAgent: Record<string, { avg: number; count: number; trend: string }>;
  pendingImprovements: number;
} {
  const avg = db.entries.length
    ? db.entries.reduce((a, b) => a + b.rating, 0) / db.entries.length
    : 0;
  
  return {
    total: db.entries.length,
    avgRating: Math.round(avg * 100) / 100,
    byAgent: getAgentSatisfaction(),
    pendingImprovements: db.improvements.filter(i => !i.appliedAt).length,
  };
}
