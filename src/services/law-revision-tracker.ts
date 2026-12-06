// src/services/law-revision-tracker.ts
// 법령 개정 이력 저장 + diff 비교

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "LawRev";
const REVISIONS_PATH = path.join(process.cwd(), "data", "law-revisions.json");

interface RevisionEntry {
  id: string;            // "법률-제26조-20250101"
  source: string;        // 법률, 시행령, 시행규칙, 지침
  article: string;       // 제26조
  date: string;          // 개정일 (YYYY-MM-DD)
  type: "신설" | "개정" | "삭제" | "일부개정";
  before: string;        // 개정 전 내용
  after: string;         // 개정 후 내용
  summary: string;       // 변경 요약
  detectedAt: string;    // 감지 시간
}

interface RevisionDB {
  revisions: RevisionEntry[];
  lastChecked: string;
}

let db: RevisionDB = { revisions: [], lastChecked: "" };

export function initRevisionTracker() {
  try {
    if (fs.existsSync(REVISIONS_PATH)) {
      db = JSON.parse(fs.readFileSync(REVISIONS_PATH, "utf-8"));
      logger.info(MOD, `법령 개정 이력 로드: ${db.revisions.length}건`);
    }
  } catch { /* 초기화 */ }
}

function save() {
  const dir = path.dirname(REVISIONS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(REVISIONS_PATH, JSON.stringify(db, null, 2));
}

// 개정 이력 추가
export function addRevision(entry: Omit<RevisionEntry, "id" | "detectedAt">): RevisionEntry {
  const id = `${entry.source}-${entry.article}-${entry.date.replace(/-/g, "")}`;
  
  // 중복 체크
  if (db.revisions.some(r => r.id === id)) {
    logger.info(MOD, `중복 이력 스킵: ${id}`);
    return db.revisions.find(r => r.id === id)!;
  }

  const full: RevisionEntry = {
    ...entry,
    id,
    detectedAt: new Date().toISOString(),
  };
  db.revisions.push(full);
  save();
  logger.info(MOD, `개정 이력 추가: ${id}`);
  return full;
}

// 특정 조항의 개정 이력 조회
export function getArticleHistory(article: string, source?: string): RevisionEntry[] {
  return db.revisions
    .filter(r => r.article === article && (!source || r.source === source))
    .sort((a, b) => b.date.localeCompare(a.date));
}

// 기간별 개정 이력 조회
export function getRevisionsByPeriod(from: string, to: string): RevisionEntry[] {
  return db.revisions
    .filter(r => r.date >= from && r.date <= to)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// 텍스트 diff 비교
export function diffText(before: string, after: string): { added: string[]; removed: string[]; changed: number } {
  const beforeLines = before.split(/[.。]\s*/).filter(Boolean);
  const afterLines = after.split(/[.。]\s*/).filter(Boolean);

  const beforeSet = new Set(beforeLines);
  const afterSet = new Set(afterLines);

  const added = afterLines.filter(l => !beforeSet.has(l));
  const removed = beforeLines.filter(l => !afterSet.has(l));

  return { added, removed, changed: added.length + removed.length };
}

// 최근 개정 요약
export function getRecentRevisions(limit = 10): RevisionEntry[] {
  return db.revisions
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
    .slice(0, limit);
}

// 통계
export function getRevisionStats(): {
  total: number;
  bySource: Record<string, number>;
  byType: Record<string, number>;
  lastChecked: string;
} {
  const bySource: Record<string, number> = {};
  const byType: Record<string, number> = {};
  
  for (const r of db.revisions) {
    bySource[r.source] = (bySource[r.source] || 0) + 1;
    byType[r.type] = (byType[r.type] || 0) + 1;
  }

  return { total: db.revisions.length, bySource, byType, lastChecked: db.lastChecked };
}

// 마지막 체크 시간 업데이트
export function markChecked() {
  db.lastChecked = new Date().toISOString();
  save();
}
