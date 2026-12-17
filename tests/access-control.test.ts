// tests/access-control.test.ts
// 🔐 관리자 API 접근 제어 — 토큰 미설정이면 403, 틀리면 401, 맞으면 통과
import { describe, it, expect, afterEach } from "vitest";
import * as http from "http";
import {
  hasAdminAccess,
  handleAdminLogin,
  needsAdminAccess,
  denyAdminAccess,
  accessControlEnabled,
} from "../src/dashboard/access";

/** 상태 코드와 본문만 기억하는 가짜 응답 */
function fakeRes() {
  const res: any = {
    statusCode: 0,
    headers: {} as Record<string, any>,
    body: "",
    writeHead(code: number, headers?: Record<string, any>) {
      this.statusCode = code;
      Object.assign(this.headers, headers || {});
      return this;
    },
    setHeader(name: string, value: any) { this.headers[name] = value; },
    end(body?: string) { this.body = body || ""; },
  };
  return res;
}

function req(init: { headers?: Record<string, string>; url?: string } = {}) {
  return { headers: init.headers || {}, url: init.url || "/" } as unknown as http.IncomingMessage;
}

afterEach(() => { delete process.env.ADMIN_API_TOKEN; });

describe("관리자 API 접근 제어", () => {
  it("토큰이 없으면 관리자 API·대화 이력이 잠긴다", () => {
    expect(accessControlEnabled()).toBe(false);
    expect(needsAdminAccess("/api/admin/agents")).toBe(true);
    expect(needsAdminAccess("/api/history")).toBe(true);
    expect(needsAdminAccess("/api/status")).toBe(false);

    expect(hasAdminAccess(req())).toBe(false);
    const res = fakeRes();
    denyAdminAccess(req(), res);
    expect(res.statusCode).toBe(403);
  });

  it("토큰이 틀리면 401, 맞으면 통과한다", () => {
    process.env.ADMIN_API_TOKEN = "s3cret-token";
    expect(hasAdminAccess(req({ headers: { "x-admin-token": "wrong" } }))).toBe(false);
    expect(hasAdminAccess(req({ headers: { "x-admin-token": "s3cret-token" } }))).toBe(true);
    expect(hasAdminAccess(req({ headers: { authorization: "Bearer s3cret-token" } }))).toBe(true);
    expect(hasAdminAccess(req())).toBe(false);

    const res = fakeRes();
    denyAdminAccess(req(), res);
    expect(res.statusCode).toBe(401);
  });

  it("?token= 으로 열면 쿠키를 심고 주소에서 토큰을 지운다", () => {
    process.env.ADMIN_API_TOKEN = "s3cret-token";
    const res = fakeRes();
    const handled = handleAdminLogin(req({ url: "/dashboard?token=s3cret-token" }), res, new URL("http://localhost/dashboard?token=s3cret-token"));
    expect(handled).toBe(true);
    expect(res.statusCode).toBe(302);
    expect(res.headers.Location).toBe("/dashboard");
    const cookie = String(res.headers["Set-Cookie"]);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("s3cret-token");

    // 심은 쿠키로는 통과한다
    const value = cookie.split(";")[0];
    expect(hasAdminAccess(req({ headers: { cookie: value } }))).toBe(true);
  });

  it("틀린 토큰으로 열면 쿠키를 주지 않는다", () => {
    process.env.ADMIN_API_TOKEN = "s3cret-token";
    const res = fakeRes();
    expect(handleAdminLogin(req({ url: "/dashboard?token=nope" }), res, new URL("http://localhost/dashboard?token=nope"))).toBe(true);
    expect(res.statusCode).toBe(401);
    expect(res.headers["Set-Cookie"]).toBeUndefined();
  });
});
