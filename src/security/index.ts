// src/security/index.ts
// 🔒 보안 모듈
// API 키 암호화 + Rate Limiting + IP 화이트리스트 + 감사 로그

import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Security";

// ═══════════════════════════════════════
// 1. API 키 암호화/복호화
// ═══════════════════════════════════════
const CIPHER_ALG = "aes-256-gcm";
const KEY_FILE = path.join(process.cwd(), "data", ".keystore");

export function encryptApiKey(plainKey: string, masterPassword: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(masterPassword, salt, 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALG, key, iv);

  let encrypted = cipher.update(plainKey, "utf-8", "hex");
  encrypted += cipher.final("hex");
  const tag = cipher.getAuthTag();

  return [
    salt.toString("hex"),
    iv.toString("hex"),
    tag.toString("hex"),
    encrypted,
  ].join(":");
}

export function decryptApiKey(encryptedStr: string, masterPassword: string): string {
  const [saltHex, ivHex, tagHex, encrypted] = encryptedStr.split(":");
  const salt = Buffer.from(saltHex, "hex");
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const key = crypto.scryptSync(masterPassword, salt, 32);

  const decipher = crypto.createDecipheriv(CIPHER_ALG, key, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(encrypted, "hex", "utf-8");
  decrypted += decipher.final("utf-8");
  return decrypted;
}

// 키스토어에 암호화된 키 저장
export function saveEncryptedKeys(keys: Record<string, string>, masterPassword: string) {
  const encrypted: Record<string, string> = {};
  for (const [name, value] of Object.entries(keys)) {
    if (value) encrypted[name] = encryptApiKey(value, masterPassword);
  }
  const dir = path.dirname(KEY_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(KEY_FILE, JSON.stringify(encrypted, null, 2));
  logger.info(MOD, `🔐 ${Object.keys(encrypted).length}개 키 암호화 저장`);
}

export function loadEncryptedKeys(masterPassword: string): Record<string, string> {
  if (!fs.existsSync(KEY_FILE)) return {};
  const data = JSON.parse(fs.readFileSync(KEY_FILE, "utf-8"));
  const decrypted: Record<string, string> = {};
  for (const [name, value] of Object.entries(data)) {
    try {
      decrypted[name] = decryptApiKey(value as string, masterPassword);
    } catch {
      logger.error(MOD, `키 복호화 실패: ${name}`);
    }
  }
  return decrypted;
}

// ═══════════════════════════════════════
// 2. Rate Limiting
// ═══════════════════════════════════════
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimits = new Map<string, RateLimitEntry>();

const RATE_LIMITS = {
  default: { maxRequests: 30, windowMs: 60_000 },      // 30 req/min
  api: { maxRequests: 100, windowMs: 60_000 },          // 100 req/min
  admin: { maxRequests: 20, windowMs: 60_000 },         // 20 req/min
  discord: { maxRequests: 15, windowMs: 60_000 },       // 15 msg/min per user
};

export type RateLimitTier = keyof typeof RATE_LIMITS;

export function checkRateLimit(identifier: string, tier: RateLimitTier = "default"): { allowed: boolean; remaining: number; resetIn: number } {
  const config = RATE_LIMITS[tier];
  const now = Date.now();
  const key = `${tier}:${identifier}`;

  let entry = rateLimits.get(key);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + config.windowMs };
    rateLimits.set(key, entry);
  }

  entry.count++;
  const remaining = Math.max(0, config.maxRequests - entry.count);
  const resetIn = Math.max(0, entry.resetAt - now);

  if (entry.count > config.maxRequests) {
    logger.warn(MOD, `⚠️ Rate limit 초과: ${identifier} (${tier})`);
    auditLog("rate_limit_exceeded", { identifier, tier, count: entry.count });
    return { allowed: false, remaining: 0, resetIn };
  }

  return { allowed: true, remaining, resetIn };
}

// 정리 (메모리 관리)
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimits) {
    if (now >= entry.resetAt) rateLimits.delete(key);
  }
}, 60_000);

// ═══════════════════════════════════════
// 3. IP 화이트리스트
// ═══════════════════════════════════════
let ipWhitelist: Set<string> = new Set();
let ipWhitelistEnabled = false;

export function setIpWhitelist(ips: string[]) {
  ipWhitelist = new Set(ips);
  ipWhitelistEnabled = ips.length > 0;
  logger.info(MOD, `IP 화이트리스트: ${ips.length}개 ${ipWhitelistEnabled ? "활성화" : "비활성화"}`);
}

export function isIpAllowed(ip: string): boolean {
  if (!ipWhitelistEnabled) return true;
  // 로컬은 항상 허용
  if (ip === "127.0.0.1" || ip === "::1" || ip === "localhost") return true;
  return ipWhitelist.has(ip);
}

// 환경변수에서 화이트리스트 로드
export function loadIpWhitelist() {
  const ips = process.env.IP_WHITELIST;
  if (ips) {
    setIpWhitelist(ips.split(",").map((ip) => ip.trim()).filter(Boolean));
  }
}

// ═══════════════════════════════════════
// 4. 감사 로그
// ═══════════════════════════════════════
const AUDIT_LOG_PATH = path.join(process.cwd(), "logs", "audit.jsonl");

interface AuditEntry {
  timestamp: string;
  event: string;
  details: Record<string, any>;
  ip?: string;
  userId?: string;
}

export function auditLog(event: string, details: Record<string, any> = {}, ip?: string, userId?: string) {
  const entry: AuditEntry = {
    timestamp: new Date().toISOString(),
    event,
    details,
    ip,
    userId,
  };

  // 파일에 추가
  const dir = path.dirname(AUDIT_LOG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(AUDIT_LOG_PATH, JSON.stringify(entry) + "\n");
}

// 감사 로그 조회 (최근 N개)
export function getAuditLogs(limit: number = 50): AuditEntry[] {
  if (!fs.existsSync(AUDIT_LOG_PATH)) return [];
  const lines = fs.readFileSync(AUDIT_LOG_PATH, "utf-8").trim().split("\n").filter(Boolean);
  return lines.slice(-limit).map((line) => {
    try { return JSON.parse(line); } catch { return null; }
  }).filter(Boolean).reverse();
}

// 감사 로그 정리 (30일 이상)
export function cleanAuditLogs(retentionDays: number = 30) {
  if (!fs.existsSync(AUDIT_LOG_PATH)) return;
  const cutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();
  const lines = fs.readFileSync(AUDIT_LOG_PATH, "utf-8").trim().split("\n").filter(Boolean);
  const kept = lines.filter((line) => {
    try {
      const entry = JSON.parse(line);
      return entry.timestamp >= cutoff;
    } catch { return false; }
  });
  fs.writeFileSync(AUDIT_LOG_PATH, kept.join("\n") + (kept.length ? "\n" : ""));
  logger.info(MOD, `감사 로그 정리: ${lines.length - kept.length}건 삭제, ${kept.length}건 유지`);
}

// ═══════════════════════════════════════
// 5. 입력 검증 (Injection 방지)
// ═══════════════════════════════════════
export function sanitizeInput(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "") // 제어 문자 제거
    .slice(0, 4000); // 최대 길이 제한
}

// ═══════════════════════════════════════
// 초기화
// ═══════════════════════════════════════
export function initSecurity() {
  loadIpWhitelist();
  logger.info(MOD, "🔒 보안 모듈 초기화 완료");

  // 매일 04:00 감사 로그 정리
  setInterval(() => cleanAuditLogs(30), 24 * 60 * 60_000);
}
