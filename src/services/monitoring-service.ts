// src/services/monitoring-service.ts
// 📡 헬스체크 & 모니터링
// Prometheus 메트릭 + 서비스 헬스체크 + Uptime 추적

import * as http from "http";
import * as https from "https";
import { logger } from "../utils/logger";
import { getStats } from "../utils/stats";

const MOD = "Monitor";

// ── 메트릭 카운터 ──
const counters: Record<string, number> = {
  messages_total: 0,
  tool_calls_total: 0,
  errors_total: 0,
  api_calls_total: 0,
  rate_limit_hits: 0,
};

const gauges: Record<string, number> = {
  uptime_seconds: 0,
  active_sessions: 0,
  law_articles_count: 68,
  plugins_loaded: 0,
  memory_used_mb: 0,
};

const histograms: Record<string, number[]> = {
  response_time_ms: [],
  token_usage: [],
};

const startTime = Date.now();

// ── 카운터 증가 ──
export function incCounter(name: string, value: number = 1) {
  counters[name] = (counters[name] || 0) + value;
}

// ── 게이지 설정 ──
export function setGauge(name: string, value: number) {
  gauges[name] = value;
}

// ── 히스토그램 관측 ──
export function observeHistogram(name: string, value: number) {
  if (!histograms[name]) histograms[name] = [];
  histograms[name].push(value);
  // 최근 1000개만 유지
  if (histograms[name].length > 1000) histograms[name] = histograms[name].slice(-500);
}

// ── Prometheus 형식 메트릭 ──
export function getPrometheusMetrics(): string {
  gauges.uptime_seconds = Math.floor((Date.now() - startTime) / 1000);
  gauges.memory_used_mb = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);

  let output = "";

  // Counters
  for (const [name, value] of Object.entries(counters)) {
    output += `# HELP girogie_${name} Counter for ${name}\n`;
    output += `# TYPE girogie_${name} counter\n`;
    output += `girogie_${name} ${value}\n`;
  }

  // Gauges
  for (const [name, value] of Object.entries(gauges)) {
    output += `# HELP girogie_${name} Gauge for ${name}\n`;
    output += `# TYPE girogie_${name} gauge\n`;
    output += `girogie_${name} ${value}\n`;
  }

  // Histograms (요약)
  for (const [name, values] of Object.entries(histograms)) {
    if (values.length === 0) continue;
    const sorted = [...values].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0;
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    const p99 = sorted[Math.floor(sorted.length * 0.99)] || 0;
    const sum = values.reduce((a, b) => a + b, 0);
    const avg = Math.round(sum / values.length);

    output += `# HELP girogie_${name} Histogram for ${name}\n`;
    output += `# TYPE girogie_${name} summary\n`;
    output += `girogie_${name}{quantile="0.5"} ${p50}\n`;
    output += `girogie_${name}{quantile="0.95"} ${p95}\n`;
    output += `girogie_${name}{quantile="0.99"} ${p99}\n`;
    output += `girogie_${name}_sum ${sum}\n`;
    output += `girogie_${name}_count ${values.length}\n`;
    output += `girogie_${name}_avg ${avg}\n`;
  }

  return output;
}

// ── 서비스 헬스체크 ──
interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  uptime: number;
  checks: ServiceCheck[];
  timestamp: string;
}

interface ServiceCheck {
  name: string;
  status: "ok" | "warn" | "error";
  latency?: number;
  message?: string;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const checks: ServiceCheck[] = [];

  // 1. Claude API
  checks.push(await checkEndpoint("Claude API", "https://api.anthropic.com", 5000));

  // 2. 법령 DB
  const lawDbPath = require("path").join(process.cwd(), "data", "law-vectors.json");
  checks.push({
    name: "법령 DB",
    status: require("fs").existsSync(lawDbPath) ? "ok" : "error",
    message: require("fs").existsSync(lawDbPath) ? "68 조항 로드됨" : "파일 없음",
  });

  // 3. 메모리
  const memMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
  checks.push({
    name: "메모리",
    status: memMB < 500 ? "ok" : memMB < 800 ? "warn" : "error",
    message: `${memMB}MB 사용 중`,
  });

  // 4. 디스크 (data/ 디렉토리)
  try {
    const { execSync } = require("child_process");
    const diskInfo = execSync("df -h /").toString().split("\n")[1];
    const usage = diskInfo?.match(/(\d+)%/)?.[1];
    const usageNum = parseInt(usage || "0");
    checks.push({
      name: "디스크",
      status: usageNum < 80 ? "ok" : usageNum < 90 ? "warn" : "error",
      message: `${usageNum}% 사용`,
    });
  } catch {
    checks.push({ name: "디스크", status: "warn", message: "확인 불가" });
  }

  // 5. Google API (선택)
  if (process.env.GOOGLE_CLIENT_ID) {
    checks.push(await checkEndpoint("Google API", "https://www.googleapis.com", 5000));
  }

  // 6. Notion API (선택)
  if (process.env.NOTION_API_KEY) {
    checks.push(await checkEndpoint("Notion API", "https://api.notion.com", 5000));
  }

  // 7. 업타임
  const uptimeSec = Math.floor((Date.now() - startTime) / 1000);
  checks.push({
    name: "업타임",
    status: uptimeSec > 60 ? "ok" : "warn",
    message: uptimeSec > 3600 ? `${Math.floor(uptimeSec / 3600)}시간 ${Math.floor((uptimeSec % 3600) / 60)}분` : `${Math.floor(uptimeSec / 60)}분 ${uptimeSec % 60}초`,
  });

  const hasError = checks.some((c) => c.status === "error");
  const hasWarn = checks.some((c) => c.status === "warn");

  return {
    status: hasError ? "unhealthy" : hasWarn ? "degraded" : "healthy",
    uptime: Math.floor((Date.now() - startTime) / 1000),
    checks,
    timestamp: new Date().toISOString(),
  };
}

async function checkEndpoint(name: string, url: string, timeout: number): Promise<ServiceCheck> {
  const start = Date.now();
  try {
    await new Promise<void>((resolve, reject) => {
      const req = https.request(url, { method: "HEAD", timeout }, (res) => {
        res.on("data", () => {});
        res.on("end", resolve);
      });
      req.on("error", reject);
      req.on("timeout", () => { req.destroy(); reject(new Error("timeout")); });
      req.end();
    });
    const latency = Date.now() - start;
    return { name, status: latency < 2000 ? "ok" : "warn", latency, message: `${latency}ms` };
  } catch (e: any) {
    return { name, status: "error", latency: Date.now() - start, message: e.message };
  }
}

// ── HTTP 라우트 ──
export function handleMonitoringRoute(req: http.IncomingMessage, res: http.ServerResponse, url: URL): boolean {
  // GET /metrics (Prometheus)
  if (url.pathname === "/metrics") {
    res.setHeader("Content-Type", "text/plain; version=0.0.4");
    res.writeHead(200);
    res.end(getPrometheusMetrics());
    return true;
  }

  // GET /health
  if (url.pathname === "/health") {
    getHealthStatus().then((health) => {
      res.setHeader("Content-Type", "application/json");
      res.writeHead(health.status === "healthy" ? 200 : health.status === "degraded" ? 200 : 503);
      res.end(JSON.stringify(health, null, 2));
    }).catch(() => {
      res.writeHead(500);
      res.end(JSON.stringify({ status: "unhealthy" }));
    });
    return true;
  }

  // GET /health/live (간단한 liveness)
  if (url.pathname === "/health/live") {
    res.writeHead(200);
    res.end("OK");
    return true;
  }

  // GET /health/ready (readiness)
  if (url.pathname === "/health/ready") {
    const lawExists = require("fs").existsSync(require("path").join(process.cwd(), "data", "law-vectors.json"));
    res.writeHead(lawExists ? 200 : 503);
    res.end(lawExists ? "READY" : "NOT READY");
    return true;
  }

  return false;
}
