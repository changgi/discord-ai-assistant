// src/utils/env-profiles.ts
// 환경별 설정 분리 (dev / staging / production)

export type Environment = "development" | "staging" | "production";

export function getEnvironment(): Environment {
  const env = process.env.NODE_ENV || "development";
  if (env === "production" || env === "prod") return "production";
  if (env === "staging" || env === "stage") return "staging";
  return "development";
}

interface EnvProfile {
  logLevel: "debug" | "info" | "warn" | "error";
  maxTokens: number;
  rateLimitMultiplier: number;
  enableDebugEndpoints: boolean;
  enableSwagger: boolean;
  enableHotReload: boolean;
  corsOrigins: string[];
  cacheTTLSeconds: number;
  metricsEnabled: boolean;
  auditRetentionDays: number;
}

const PROFILES: Record<Environment, EnvProfile> = {
  development: {
    logLevel: "debug",
    maxTokens: 2048,
    rateLimitMultiplier: 5,      // 개발 시 제한 완화
    enableDebugEndpoints: true,
    enableSwagger: true,
    enableHotReload: true,
    corsOrigins: ["*"],
    cacheTTLSeconds: 60,
    metricsEnabled: true,
    auditRetentionDays: 7,
  },
  staging: {
    logLevel: "info",
    maxTokens: 2048,
    rateLimitMultiplier: 2,
    enableDebugEndpoints: true,
    enableSwagger: true,
    enableHotReload: false,
    corsOrigins: ["https://staging.archives.go.kr"],
    cacheTTLSeconds: 300,
    metricsEnabled: true,
    auditRetentionDays: 30,
  },
  production: {
    logLevel: "warn",
    maxTokens: 4096,
    rateLimitMultiplier: 1,
    enableDebugEndpoints: false,
    enableSwagger: false,        // 프로덕션에서 Swagger 비활성화
    enableHotReload: false,
    corsOrigins: ["https://archives.go.kr", "https://education.archives.go.kr"],
    cacheTTLSeconds: 600,
    metricsEnabled: true,
    auditRetentionDays: 90,
  },
};

export function getProfile(): EnvProfile {
  return PROFILES[getEnvironment()];
}

export function isProduction(): boolean {
  return getEnvironment() === "production";
}

export function isDevelopment(): boolean {
  return getEnvironment() === "development";
}
