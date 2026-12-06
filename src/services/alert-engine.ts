// src/services/alert-engine.ts
// 기록물 이관 기한 자동 알림 엔진
// D-30, D-7, D-day 에 Discord/Kakao 자동 알림 발송
// cron 방식: 매일 09:00 실행

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";
import { calculateTransfer } from "./transfer-calculator";

const MOD = "Alert";

type AlertLevel = "info" | "warning" | "urgent" | "overdue";

interface AlertRecord {
  name: string;
  productionYear: number;
  retentionPeriod: "1년" | "3년" | "5년" | "10년" | "30년" | "준영구" | "영구";
  department?: string;
  responsible?: string;
}

interface Alert {
  id: string;
  record: AlertRecord;
  level: AlertLevel;
  daysUntilDeadline: number;
  message: string;
  createdAt: string;
  acknowledged: boolean;
}

interface AlertConfig {
  thresholds: number[];       // 알림 기준일 (D-30, D-7, D-1, D-day)
  checkInterval: number;      // 체크 간격 (ms)
  discordChannelId?: string;
  enabled: boolean;
}

const DEFAULT_CONFIG: AlertConfig = {
  thresholds: [30, 14, 7, 3, 1, 0, -1],  // D-30, D-14, D-7, D-3, D-1, D-day, 경과
  checkInterval: 86400000,  // 24시간
  enabled: true,
};

const DATA_DIR = path.join(process.cwd(), "data");
const RECORDS_PATH = path.join(DATA_DIR, "monitored-records.json");
const ALERTS_PATH = path.join(DATA_DIR, "alerts-history.json");

// 모니터링 대상 기록물 로드
function loadRecords(): AlertRecord[] {
  try {
    if (fs.existsSync(RECORDS_PATH)) {
      return JSON.parse(fs.readFileSync(RECORDS_PATH, "utf-8"));
    }
  } catch { /* empty */ }
  return [];
}

function saveRecords(records: AlertRecord[]) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(RECORDS_PATH, JSON.stringify(records, null, 2));
}

// 알림 이력 저장
function saveAlerts(alerts: Alert[]) {
  // 최근 100개만 유지
  const recent = alerts.slice(-100);
  fs.writeFileSync(ALERTS_PATH, JSON.stringify(recent, null, 2));
}

function loadAlerts(): Alert[] {
  try {
    if (fs.existsSync(ALERTS_PATH)) return JSON.parse(fs.readFileSync(ALERTS_PATH, "utf-8"));
  } catch { /* empty */ }
  return [];
}

// 모니터링 대상 추가
export function addMonitoredRecord(record: AlertRecord): AlertRecord {
  const records = loadRecords();
  records.push(record);
  saveRecords(records);
  logger.info(MOD, `모니터링 추가: ${record.name} (${record.productionYear}/${record.retentionPeriod})`);
  return record;
}

// 모니터링 대상 목록
export function listMonitoredRecords(): AlertRecord[] {
  return loadRecords();
}

// 핵심: 기한 체크 + 알림 생성
export function checkDeadlines(config: AlertConfig = DEFAULT_CONFIG): Alert[] {
  const records = loadRecords();
  const existingAlerts = loadAlerts();
  const newAlerts: Alert[] = [];
  const currentYear = new Date().getFullYear();
  const currentDayOfYear = Math.floor((Date.now() - new Date(currentYear, 0, 0).getTime()) / 86400000);

  for (const record of records) {
    const result = calculateTransfer(record.productionYear, record.retentionPeriod);
    if (result.status === "해당없음" || result.status === "보존중") continue;

    const deadlineDate = new Date(result.transferDeadline, 0, 1);
    const daysUntil = Math.ceil((deadlineDate.getTime() - Date.now()) / 86400000);

    // 임계값에 해당하는지 체크
    for (const threshold of config.thresholds) {
      if (Math.abs(daysUntil - threshold) <= 1) {
        // 오늘 같은 알림을 이미 보냈는지 확인
        const today = new Date().toISOString().slice(0, 10);
        const alreadySent = existingAlerts.some(
          a => a.record.name === record.name && a.createdAt.startsWith(today) && a.daysUntilDeadline === threshold
        );
        if (alreadySent) continue;

        const level: AlertLevel = daysUntil < 0 ? "overdue" : daysUntil <= 7 ? "urgent" : daysUntil <= 30 ? "warning" : "info";
        const icon = level === "overdue" ? "❌" : level === "urgent" ? "🔴" : level === "warning" ? "🟡" : "ℹ️";

        const alert: Alert = {
          id: `ALT-${Date.now().toString(36)}`,
          record,
          level,
          daysUntilDeadline: daysUntil,
          message: daysUntil < 0
            ? `${icon} [이관 기한 경과] ${record.name} — 이관 기한이 ${Math.abs(daysUntil)}일 경과했습니다! 즉시 이관 조치가 필요합니다.`
            : daysUntil === 0
            ? `${icon} [오늘 마감] ${record.name} — 오늘이 이관 기한입니다!`
            : `${icon} [이관 D-${daysUntil}] ${record.name} (${record.productionYear}년/${record.retentionPeriod}) — 이관 기한까지 ${daysUntil}일 남았습니다.`,
          createdAt: new Date().toISOString(),
          acknowledged: false,
        };

        newAlerts.push(alert);
        logger.info(MOD, `알림 생성: ${alert.message}`);
      }
    }
  }

  // 저장
  if (newAlerts.length > 0) {
    saveAlerts([...existingAlerts, ...newAlerts]);
  }

  return newAlerts;
}

// 알림 포맷팅 (Discord Embed용)
export function formatAlertsForDiscord(alerts: Alert[]): string {
  if (alerts.length === 0) return "✅ 새로운 이관 알림이 없습니다.";

  const urgent = alerts.filter(a => a.level === "urgent" || a.level === "overdue");
  const warning = alerts.filter(a => a.level === "warning");
  const info = alerts.filter(a => a.level === "info");

  let msg = `📢 **기록물 이관 알림** (${alerts.length}건)\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (urgent.length > 0) {
    msg += `🔴 **긴급** (${urgent.length}건)\n`;
    for (const a of urgent) msg += `${a.message}\n`;
    msg += "\n";
  }
  if (warning.length > 0) {
    msg += `🟡 **주의** (${warning.length}건)\n`;
    for (const a of warning) msg += `${a.message}\n`;
    msg += "\n";
  }
  if (info.length > 0) {
    msg += `ℹ️ **안내** (${info.length}건)\n`;
    for (const a of info) msg += `${a.message}\n`;
  }

  return msg;
}

// 알림 이력 조회
export function getAlertHistory(limit: number = 20): Alert[] {
  return loadAlerts().slice(-limit);
}

// 스케줄러 (setInterval 기반)
let schedulerInterval: ReturnType<typeof setInterval> | null = null;

export function startAlertScheduler(config: AlertConfig = DEFAULT_CONFIG, onAlert?: (alerts: Alert[]) => void) {
  if (schedulerInterval) clearInterval(schedulerInterval);
  if (!config.enabled) return;

  logger.info(MOD, `알림 스케줄러 시작 (간격: ${config.checkInterval / 1000}초)`);

  const check = () => {
    const alerts = checkDeadlines(config);
    if (alerts.length > 0 && onAlert) {
      onAlert(alerts);
    }
  };

  // 즉시 1회 실행
  check();
  schedulerInterval = setInterval(check, config.checkInterval);
}

export function stopAlertScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    logger.info(MOD, "알림 스케줄러 중지");
  }
}
