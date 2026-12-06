// src/utils/logger.ts
import * as fs from "fs";
import * as path from "path";
import { config } from "./config";

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const COLORS = {
  debug: "\x1b[36m",  // Cyan
  info: "\x1b[32m",   // Green
  warn: "\x1b[33m",   // Yellow
  error: "\x1b[31m",  // Red
  reset: "\x1b[0m",
};

const currentLevel = LEVELS[config.bot.logLevel as LogLevel] ?? LEVELS.info;

// 대시보드 로그 푸시 콜백
let dashboardPush: ((level: string, module: string, message: string) => void) | null = null;
export function setDashboardPush(fn: typeof dashboardPush) { dashboardPush = fn; }

// ── 파일 로깅 + 로테이션 ──
const LOG_DIR = path.join(process.cwd(), "logs");
const MAX_LOG_FILES = 14; // 14일분 보관

function getLogFilePath(): string {
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  return path.join(LOG_DIR, `app-${date}.log`);
}

function writeToFile(line: string) {
  try {
    fs.appendFileSync(getLogFilePath(), line + "\n");
  } catch (_) { /* non-critical */ }
}

function rotateLogFiles() {
  try {
    if (!fs.existsSync(LOG_DIR)) return;
    const files = fs.readdirSync(LOG_DIR)
      .filter(f => f.startsWith("app-") && f.endsWith(".log"))
      .sort();
    while (files.length > MAX_LOG_FILES) {
      const oldest = files.shift()!;
      fs.unlinkSync(path.join(LOG_DIR, oldest));
    }
  } catch (_) { /* non-critical */ }
}

// 시작 시 로테이션
rotateLogFiles();
// 매일 0시 로테이션
setInterval(rotateLogFiles, 24 * 60 * 60 * 1000);

function log(level: LogLevel, module: string, message: string, data?: any) {
  if (LEVELS[level] < currentLevel) return;

  const timestamp = new Date().toISOString().slice(11, 23);
  const color = COLORS[level];
  const prefix = `${color}[${timestamp}][${level.toUpperCase()}][${module}]${COLORS.reset}`;

  if (data) {
    console.log(`${prefix} ${message}`, typeof data === "object" ? JSON.stringify(data, null, 2) : data);
  } else {
    console.log(`${prefix} ${message}`);
  }

  // 파일 로깅 (ANSI 컬러 제외)
  const fileLine = `[${new Date().toISOString()}][${level.toUpperCase()}][${module}] ${message}${data ? " " + JSON.stringify(data) : ""}`;
  writeToFile(fileLine);

  // 대시보드 전송
  if (dashboardPush) dashboardPush(level, module, message);
}

export const logger = {
  debug: (module: string, msg: string, data?: any) => log("debug", module, msg, data),
  info: (module: string, msg: string, data?: any) => log("info", module, msg, data),
  warn: (module: string, msg: string, data?: any) => log("warn", module, msg, data),
  error: (module: string, msg: string, data?: any) => log("error", module, msg, data),
};
