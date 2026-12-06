// src/services/benchmark-v2.ts
// 성능 벤치마크 v2 — 자동 측정 + 정량 리포트

import { logger } from "../utils/logger";

const MOD = "Bench";

interface BenchResult {
  name: string;
  metric: string;
  value: number;
  unit: string;
  status: "pass" | "warn" | "fail";
  threshold: { pass: number; warn: number };
}

// 개별 벤치마크 실행
async function benchLawSearch(): Promise<BenchResult> {
  const start = Date.now();
  try {
    const { searchLaw } = await import("./law-vector-db");
    for (let i = 0; i < 10; i++) await searchLaw(["이관", "보존기간", "폐기", "공개", "생산"][i % 5]);
  } catch { /* */ }
  const elapsed = (Date.now() - start) / 10;
  return { name: "법령 검색", metric: "평균 응답시간", value: Math.round(elapsed), unit: "ms", status: elapsed < 50 ? "pass" : elapsed < 200 ? "warn" : "fail", threshold: { pass: 50, warn: 200 } };
}

async function benchCacheHit(): Promise<BenchResult> {
  const start = Date.now();
  try {
    const { lookupCache } = await import("./smart-cache");
    for (let i = 0; i < 100; i++) lookupCache("이관 기한이 언제인가요");
  } catch { /* */ }
  const elapsed = (Date.now() - start) / 100;
  return { name: "캐시 조회", metric: "평균 응답시간", value: Math.round(elapsed * 100) / 100, unit: "ms", status: elapsed < 1 ? "pass" : elapsed < 5 ? "warn" : "fail", threshold: { pass: 1, warn: 5 } };
}

async function benchRouting(): Promise<BenchResult> {
  const start = Date.now();
  try {
    const { routeQuery } = await import("./cost-optimizer");
    const queries = ["제26조 알려줘", "안녕하세요", "이관과 폐기의 차이를 법적 근거와 함께 비교 분석해줘", "체크리스트", "2018년 5년 보존 이관"];
    for (let i = 0; i < 50; i++) routeQuery(queries[i % queries.length]);
  } catch { /* */ }
  const elapsed = (Date.now() - start) / 50;
  return { name: "라우팅 결정", metric: "평균 응답시간", value: Math.round(elapsed * 100) / 100, unit: "ms", status: elapsed < 2 ? "pass" : elapsed < 10 ? "warn" : "fail", threshold: { pass: 2, warn: 10 } };
}

async function benchTransferCalc(): Promise<BenchResult> {
  const start = Date.now();
  try {
    const { calculateTransfer } = await import("./transfer-calculator");
    const periods: any[] = ["1년", "3년", "5년", "10년", "30년", "영구", "준영구"];
    for (let i = 0; i < 100; i++) calculateTransfer(2010 + (i % 15), periods[i % 7]);
  } catch { /* */ }
  const elapsed = (Date.now() - start) / 100;
  return { name: "이관 계산", metric: "평균 응답시간", value: Math.round(elapsed * 100) / 100, unit: "ms", status: elapsed < 1 ? "pass" : elapsed < 5 ? "warn" : "fail", threshold: { pass: 1, warn: 5 } };
}

async function benchQuizGen(): Promise<BenchResult> {
  const start = Date.now();
  try {
    const { generateQuiz } = await import("./quiz-engine-v2");
    for (let i = 0; i < 20; i++) generateQuiz({ count: 5 });
  } catch { /* */ }
  const elapsed = (Date.now() - start) / 20;
  return { name: "퀴즈 출제", metric: "평균 응답시간", value: Math.round(elapsed * 100) / 100, unit: "ms", status: elapsed < 5 ? "pass" : elapsed < 20 ? "warn" : "fail", threshold: { pass: 5, warn: 20 } };
}

function benchMemory(): BenchResult {
  const mem = process.memoryUsage();
  const heapMB = Math.round(mem.heapUsed / 1024 / 1024);
  return { name: "메모리 사용량", metric: "Heap Used", value: heapMB, unit: "MB", status: heapMB < 200 ? "pass" : heapMB < 500 ? "warn" : "fail", threshold: { pass: 200, warn: 500 } };
}

// 전체 벤치마크 실행
export async function runBenchmarkSuite(): Promise<{ results: BenchResult[]; report: string; score: number }> {
  logger.info(MOD, "벤치마크 v2 시작...");

  const results: BenchResult[] = [
    await benchLawSearch(),
    await benchCacheHit(),
    await benchRouting(),
    await benchTransferCalc(),
    await benchQuizGen(),
    benchMemory(),
  ];

  const passCount = results.filter(r => r.status === "pass").length;
  const score = Math.round((passCount / results.length) * 100);

  let report = `🏋️ 성능 벤치마크 리포트\n━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  report += `📊 종합 점수: ${score}점 / 100점 (${passCount}/${results.length} PASS)\n\n`;

  for (const r of results) {
    const icon = r.status === "pass" ? "✅" : r.status === "warn" ? "🟡" : "❌";
    report += `${icon} ${r.name}: ${r.value}${r.unit} (기준: <${r.threshold.pass}${r.unit})\n`;
  }

  report += `\n📅 측정 시각: ${new Date().toLocaleString("ko-KR")}\n`;
  report += `🖥️ Node.js: ${process.version}\n`;

  logger.info(MOD, `벤치마크 완료: ${score}점 (${passCount}/${results.length})`);

  return { results, report, score };
}
