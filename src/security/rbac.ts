// src/security/rbac.ts
// 👥 RBAC (Role-Based Access Control)
// 관리자/교수/수강생 역할별 기능 접근 제어

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "RBAC";
const USERS_PATH = path.join(process.cwd(), "data", "users.json");

// ── 역할 정의 ──
export type Role = "admin" | "instructor" | "student" | "guest";

export interface Permission {
  tools: string[];       // 사용 가능한 도구 패턴 (와일드카드 지원)
  agents: string[];      // 사용 가능한 에이전트
  features: string[];    // 사용 가능한 기능
  rateLimit: number;     // 분당 최대 요청 수
  maxTokens: number;     // 최대 응답 토큰
}

const ROLE_PERMISSIONS: Record<Role, Permission> = {
  admin: {
    tools: ["*"],
    agents: ["*"],
    features: ["admin_panel", "plugin_manage", "user_manage", "analytics", "briefing", "notification", "ab_test"],
    rateLimit: 100,
    maxTokens: 4096,
  },
  instructor: {
    tools: ["law_*", "calendar_*", "notion_*", "drive_*", "gmail_*", "youtube_*", "chroma_*"],
    agents: ["education", "legal", "document", "media", "general"],
    features: ["briefing", "analytics", "notification"],
    rateLimit: 40,
    maxTokens: 2048,
  },
  student: {
    tools: ["law_*", "chroma_*", "calendar_list_events", "calendar_search_events"],
    agents: ["legal", "education", "general"],
    features: [],
    rateLimit: 20,
    maxTokens: 1024,
  },
  guest: {
    tools: ["law_search", "law_get_article", "law_get_category"],
    agents: ["legal", "general"],
    features: [],
    rateLimit: 10,
    maxTokens: 512,
  },
};

// ── 사용자 데이터 ──
interface UserRecord {
  id: string;
  platform: string;      // discord, slack, kakao
  displayName: string;
  role: Role;
  createdAt: string;
  lastActive: string;
}

let users: Map<string, UserRecord> = new Map();

// ── 초기화 ──
export function initRBAC() {
  try {
    if (fs.existsSync(USERS_PATH)) {
      const data: UserRecord[] = JSON.parse(fs.readFileSync(USERS_PATH, "utf-8"));
      data.forEach((u) => users.set(u.id, u));
    }
  } catch {}

  // 환경변수에서 관리자 등록
  const adminIds = (process.env.ADMIN_USER_IDS || "").split(",").filter(Boolean);
  for (const id of adminIds) {
    if (!users.has(id)) {
      users.set(id, {
        id, platform: "discord", displayName: "Admin",
        role: "admin", createdAt: new Date().toISOString(), lastActive: new Date().toISOString(),
      });
    } else {
      users.get(id)!.role = "admin";
    }
  }

  logger.info(MOD, `👥 RBAC 초기화: ${users.size}명 (관리자 ${adminIds.length}명)`);
  saveUsers();
}

function saveUsers() {
  const dir = path.dirname(USERS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(USERS_PATH, JSON.stringify([...users.values()], null, 2));
}

// ── 사용자 조회/등록 ──
export function getUser(userId: string): UserRecord | null {
  return users.get(userId) || null;
}

export function getOrCreateUser(userId: string, platform: string, displayName: string): UserRecord {
  let user = users.get(userId);
  if (!user) {
    user = {
      id: userId, platform, displayName,
      role: "student",  // 기본 역할
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };
    users.set(userId, user);
    saveUsers();
    logger.info(MOD, `신규 사용자: ${displayName} (${platform}, ${user.role})`);
  } else {
    user.lastActive = new Date().toISOString();
  }
  return user;
}

// ── 역할 변경 ──
export function setUserRole(userId: string, role: Role): boolean {
  const user = users.get(userId);
  if (!user) return false;
  const oldRole = user.role;
  user.role = role;
  saveUsers();
  logger.info(MOD, `역할 변경: ${user.displayName} ${oldRole} → ${role}`);
  return true;
}

// ── 권한 체크 ──
export function getUserPermissions(userId: string): Permission {
  const user = users.get(userId);
  const role: Role = user?.role || "guest";
  return ROLE_PERMISSIONS[role];
}

export function canUseTool(userId: string, toolName: string): boolean {
  const perms = getUserPermissions(userId);
  return perms.tools.some((pattern) => matchPattern(pattern, toolName));
}

export function canUseAgent(userId: string, agentType: string): boolean {
  const perms = getUserPermissions(userId);
  return perms.agents.includes("*") || perms.agents.includes(agentType);
}

export function canUseFeature(userId: string, feature: string): boolean {
  const perms = getUserPermissions(userId);
  return perms.features.includes(feature);
}

export function getUserRateLimit(userId: string): number {
  return getUserPermissions(userId).rateLimit;
}

export function getUserMaxTokens(userId: string): number {
  return getUserPermissions(userId).maxTokens;
}

// ── 패턴 매칭 (와일드카드) ──
function matchPattern(pattern: string, value: string): boolean {
  if (pattern === "*") return true;
  if (pattern.endsWith("*")) {
    return value.startsWith(pattern.slice(0, -1));
  }
  return pattern === value;
}

// ── 사용자 목록 ──
export function listUsers(role?: Role): UserRecord[] {
  const all = [...users.values()];
  return role ? all.filter((u) => u.role === role) : all;
}

// ── 역할 정보 ──
export function getRoleInfo(role: Role): { name: string; emoji: string; description: string } {
  const info: Record<Role, { name: string; emoji: string; description: string }> = {
    admin: { name: "관리자", emoji: "👑", description: "모든 기능 접근 가능" },
    instructor: { name: "교수/강사", emoji: "🎓", description: "교육 관련 전체 기능 + 분석" },
    student: { name: "수강생", emoji: "📖", description: "법령 검색 + 일정 조회" },
    guest: { name: "게스트", emoji: "👤", description: "법령 검색만 가능" },
  };
  return info[role];
}

export function getAllRoles(): Array<{ role: Role } & ReturnType<typeof getRoleInfo> & { permissions: Permission }> {
  return (["admin", "instructor", "student", "guest"] as Role[]).map((role) => ({
    role,
    ...getRoleInfo(role),
    permissions: ROLE_PERMISSIONS[role],
  }));
}
