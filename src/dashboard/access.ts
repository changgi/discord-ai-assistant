// src/dashboard/access.ts
// 🔐 대시보드 접근 제어
//
// nginx 가 /dashboard 와 /api 를 그대로 프록시하므로, 관리자 API(/api/admin/*)와
// 대화 이력(/api/history)은 인증 없이 열어 두면 누구나 호출할 수 있다.
//
// 두 경로는 ADMIN_API_TOKEN 을 요구하고, 토큰이 설정되지 않았으면 403 으로 닫는다.
//   · 스크립트: X-Admin-Token: <토큰> 또는 Authorization: Bearer <토큰>
//   · 브라우저: /dashboard?token=<토큰> 으로 한 번 열면 HttpOnly 쿠키를 심고 주소에서 토큰을 지운다.

import * as http from "http";
import * as crypto from "crypto";

const COOKIE_NAME = "dash_admin";
const COOKIE_MAX_AGE = 60 * 60 * 12; // 12시간

/** 설정된 관리자 토큰. 없으면 빈 문자열 */
export function adminToken(): string {
  return (process.env.ADMIN_API_TOKEN || "").trim();
}

/** 접근 제어가 켜져 있는지 (토큰이 설정되어 있는지) */
export function accessControlEnabled(): boolean {
  return adminToken().length > 0;
}

/** 쿠키에 넣을 값 — 토큰 원문이 브라우저에 남지 않도록 HMAC 으로 바꾼다 */
function cookieValue(): string {
  return crypto.createHmac("sha256", adminToken()).update("dashboard-admin").digest("base64url");
}

/** 길이를 흘리지 않는 토큰 비교 */
function tokenMatches(given: string): boolean {
  const expected = adminToken();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readCookie(req: http.IncomingMessage, name: string): string {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    return part.slice(idx + 1).trim();
  }
  return "";
}

/**
 * 요청이 관리자 접근 권한을 갖는지.
 * 토큰이 설정되지 않았으면 항상 false — 열어 두지 않고 닫는다.
 */
export function hasAdminAccess(req: http.IncomingMessage): boolean {
  if (!accessControlEnabled()) return false;

  const header = String(req.headers["x-admin-token"] || "").trim();
  if (header && tokenMatches(header)) return true;

  const bearer = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (bearer && tokenMatches(bearer)) return true;

  return readCookie(req, COOKIE_NAME) === cookieValue();
}

/**
 * ?token=<관리자 토큰> 으로 들어온 대시보드 열기를 처리한다.
 * 쿠키를 심고 토큰이 붙은 주소를 지우기 위해 같은 경로로 다시 보낸다.
 *
 * :return: 처리했으면 true (응답을 이미 보냈다)
 */
export function handleAdminLogin(req: http.IncomingMessage, res: http.ServerResponse, url: URL): boolean {
  const given = (url.searchParams.get("token") || "").trim();
  if (!given) return false;

  if (!accessControlEnabled() || !tokenMatches(given)) {
    res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(accessControlEnabled()
      ? "관리자 토큰이 올바르지 않습니다."
      : "ADMIN_API_TOKEN 이 설정되지 않아 대시보드가 잠겨 있습니다.");
    return true;
  }

  const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${cookieValue()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}${secure}`
  );
  res.writeHead(302, { Location: url.pathname });
  res.end();
  return true;
}

/** 인증이 필요한 경로인지 */
export function needsAdminAccess(pathname: string): boolean {
  return pathname.startsWith("/api/admin")
    || pathname === "/admin"
    || pathname === "/api/history";
}

/** 403 — 토큰이 설정되지 않아 닫힌 경우 */
export function sendLocked(res: http.ServerResponse): void {
  res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({
    error: "관리자 API 가 잠겨 있습니다. 서버에 ADMIN_API_TOKEN 을 설정하세요.",
  }));
}

/** 401 — 토큰이 필요한 경우 */
export function sendUnauthorized(res: http.ServerResponse): void {
  res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({
    error: "관리자 토큰이 필요합니다. X-Admin-Token 헤더 또는 /dashboard?token=<토큰> 으로 여세요.",
  }));
}

/** 경로별 응답: 잠김(403) / 토큰 필요(401) */
export function denyAdminAccess(req: http.IncomingMessage, res: http.ServerResponse): void {
  if (!accessControlEnabled()) sendLocked(res);
  else sendUnauthorized(res);
}
