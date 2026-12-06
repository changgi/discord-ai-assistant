// src/error-boundary.ts
// 전역 에러 핸들링 + Graceful Shutdown

import { logger } from "./utils/logger";

const MOD = "ErrorBoundary";

let isShuttingDown = false;
const shutdownCallbacks: Array<() => Promise<void>> = [];

// graceful shutdown 콜백 등록
export function onShutdown(cb: () => Promise<void>) {
  shutdownCallbacks.push(cb);
}

// 전역 에러 핸들러 초기화
export function initErrorBoundary() {
  // 처리되지 않은 Promise 거부
  process.on("unhandledRejection", (reason: any) => {
    logger.error(MOD, `Unhandled Promise Rejection: ${reason?.message || reason}`);
    if (reason?.stack) logger.error(MOD, reason.stack);
  });

  // 처리되지 않은 예외
  process.on("uncaughtException", (error: Error) => {
    logger.error(MOD, `Uncaught Exception: ${error.message}`);
    logger.error(MOD, error.stack || "no stack");
    // 복구 불가능한 상태 → graceful shutdown
    gracefulShutdown("uncaughtException").then(() => process.exit(1));
  });

  // 시그널 핸들링
  for (const signal of ["SIGTERM", "SIGINT", "SIGUSR2"] as const) {
    process.on(signal, () => {
      logger.info(MOD, `${signal} 수신 → Graceful Shutdown 시작`);
      gracefulShutdown(signal).then(() => process.exit(0));
    });
  }

  logger.info(MOD, "전역 에러 핸들러 초기화 완료");
}

async function gracefulShutdown(reason: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(MOD, `Graceful Shutdown (${reason}) — ${shutdownCallbacks.length}개 콜백 실행`);

  // 최대 10초 내 종료
  const timeout = setTimeout(() => {
    logger.error(MOD, "Shutdown 타임아웃 (10초) → 강제 종료");
    process.exit(1);
  }, 10000);

  for (const cb of shutdownCallbacks) {
    try {
      await cb();
    } catch (e: any) {
      logger.error(MOD, `Shutdown 콜백 실패: ${e.message}`);
    }
  }

  clearTimeout(timeout);
  logger.info(MOD, "Graceful Shutdown 완료");
}

// 안전한 비동기 래퍼
export function safeAsync<T>(fn: () => Promise<T>, fallback: T, context?: string): Promise<T> {
  return fn().catch((err) => {
    logger.error(MOD, `${context || "safeAsync"} 실패: ${err.message}`);
    return fallback;
  });
}
