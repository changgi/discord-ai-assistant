// src/services/law-change-detector.ts
// 법제처 OpenAPI 연동 — 공공기록물법 개정 자동 감지
// 일 1회 체크 → 변경 시 Discord 알림 + DB 갱신 알림

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "LawChange";

interface LawVersion {
  lawId: string;
  lawName: string;
  lastChecked: string;
  lastRevisionDate: string;
  revisionType: string;  // "일부개정", "전부개정", "신규제정"
  status: "current" | "revised" | "unknown";
}

interface ChangeRecord {
  detectedAt: string;
  lawName: string;
  changeType: string;
  summary: string;
  notified: boolean;
}

const DATA_PATH = path.join(process.cwd(), "data", "law-versions.json");
const CHANGES_PATH = path.join(process.cwd(), "data", "law-changes.json");

// 모니터링 대상 법령
const MONITORED_LAWS: LawVersion[] = [
  { lawId: "11991", lawName: "공공기록물 관리에 관한 법률", lastChecked: "", lastRevisionDate: "2024-01-09", revisionType: "일부개정", status: "current" },
  { lawId: "11991_시행령", lawName: "공공기록물 관리에 관한 법률 시행령", lastChecked: "", lastRevisionDate: "2024-06-11", revisionType: "일부개정", status: "current" },
  { lawId: "12844", lawName: "전자정부법", lastChecked: "", lastRevisionDate: "2024-01-16", revisionType: "일부개정", status: "current" },
  { lawId: "14839", lawName: "공공기관의 정보공개에 관한 법률", lastChecked: "", lastRevisionDate: "2023-09-22", revisionType: "일부개정", status: "current" },
  { lawId: "16930", lawName: "개인정보 보호법", lastChecked: "", lastRevisionDate: "2024-03-15", revisionType: "일부개정", status: "current" },
];

function loadVersions(): LawVersion[] {
  try {
    if (fs.existsSync(DATA_PATH)) return JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  } catch { /* */ }
  return MONITORED_LAWS;
}

function saveVersions(versions: LawVersion[]) {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(versions, null, 2));
}

function loadChanges(): ChangeRecord[] {
  try {
    if (fs.existsSync(CHANGES_PATH)) return JSON.parse(fs.readFileSync(CHANGES_PATH, "utf-8"));
  } catch { /* */ }
  return [];
}

function saveChanges(changes: ChangeRecord[]) {
  fs.writeFileSync(CHANGES_PATH, JSON.stringify(changes.slice(-50), null, 2));
}

// 법제처 OpenAPI 호출 (시뮬레이션 — 실제 사용 시 API 키 필요)
async function fetchLawInfo(lawId: string): Promise<{ revisionDate: string; revisionType: string } | null> {
  // 실제 법제처 API: https://www.law.go.kr/DRF/lawService.do
  // OC=${API_KEY}&target=law&type=XML&ID=${lawId}
  // 현재는 시뮬레이션 모드
  const apiKey = process.env.LAW_API_KEY;
  if (!apiKey) {
    logger.info(MOD, `법제처 API 키 미설정 — 시뮬레이션 모드`);
    return null;
  }

  try {
    const url = `https://www.law.go.kr/DRF/lawService.do?OC=${apiKey}&target=law&type=JSON&ID=${lawId}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) return null;
    const data: any = await response.json();
    return {
      revisionDate: data.기본정보?.시행일자 || "",
      revisionType: data.기본정보?.개정구분 || "unknown",
    };
  } catch (e) {
    logger.error(MOD, `법제처 API 오류: ${e}`);
    return null;
  }
}

// 변경 감지 실행
export async function checkLawChanges(): Promise<ChangeRecord[]> {
  const versions = loadVersions();
  const newChanges: ChangeRecord[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const law of versions) {
    law.lastChecked = today;

    const info = await fetchLawInfo(law.lawId);
    if (info && info.revisionDate !== law.lastRevisionDate) {
      const change: ChangeRecord = {
        detectedAt: new Date().toISOString(),
        lawName: law.lawName,
        changeType: info.revisionType,
        summary: `${law.lawName}이(가) ${info.revisionType}되었습니다. (${law.lastRevisionDate} → ${info.revisionDate})`,
        notified: false,
      };
      newChanges.push(change);
      law.lastRevisionDate = info.revisionDate;
      law.revisionType = info.revisionType;
      law.status = "revised";
      logger.info(MOD, `⚖️ 법령 변경 감지: ${change.summary}`);
    }
  }

  saveVersions(versions);

  if (newChanges.length > 0) {
    const existing = loadChanges();
    saveChanges([...existing, ...newChanges]);
  }

  return newChanges;
}

// 변경 알림 포맷
export function formatLawChangeAlert(changes: ChangeRecord[]): string {
  if (changes.length === 0) return "✅ 모니터링 중인 법령에 변경사항이 없습니다.";

  let msg = `⚖️ **법령 변경 감지** (${changes.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const c of changes) {
    msg += `📌 **${c.lawName}**\n`;
    msg += `   변경: ${c.changeType}\n`;
    msg += `   내용: ${c.summary}\n`;
    msg += `   감지: ${c.detectedAt.slice(0, 10)}\n\n`;
  }
  msg += `⚠️ 법령 DB 재구축이 필요할 수 있습니다: \`npx tsx scripts/build-full-law-db.ts\``;
  return msg;
}

// 모니터링 현황 조회
export function getLawMonitoringStatus(): string {
  const versions = loadVersions();
  let status = `⚖️ 법령 모니터링 현황 (${versions.length}개)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  for (const v of versions) {
    const icon = v.status === "revised" ? "🔄" : "✅";
    status += `${icon} ${v.lawName}\n`;
    status += `   최종 개정: ${v.lastRevisionDate} (${v.revisionType})\n`;
    status += `   마지막 체크: ${v.lastChecked || "미확인"}\n\n`;
  }
  return status;
}

// 변경 이력 조회
export function getChangeHistory(): ChangeRecord[] {
  return loadChanges();
}
