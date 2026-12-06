// src/services/ab-test-service.ts
// 🧪 A/B 테스트 프레임워크
// 에이전트 프롬프트/모델 비교 실험 + 자동 성능 측정

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "ABTest";
const DATA_PATH = path.join(process.cwd(), "data", "ab-tests.json");

// ── 실험 정의 ──
export interface Experiment {
  id: string;
  name: string;
  description: string;
  status: "draft" | "running" | "completed" | "paused";
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  variants: Variant[];
  trafficSplit: number[];     // 각 variant의 트래픽 비율 (합계 100)
  targetAgent?: string;       // 특정 에이전트 대상 (없으면 전체)
  minSamples: number;         // 최소 샘플 수
  metrics: ExperimentMetrics;
}

export interface Variant {
  id: string;
  name: string;
  type: "prompt" | "model" | "temperature" | "custom";
  value: string;              // 프롬프트 텍스트 or 모델명 or 파라미터 값
  description: string;
}

export interface ExperimentMetrics {
  variants: VariantMetrics[];
}

export interface VariantMetrics {
  variantId: string;
  samples: number;
  avgResponseTime: number;
  avgSatisfaction: number;
  avgTokenUsage: number;
  toolCallRate: number;       // 도구 호출 비율
  errorRate: number;
  results: SampleResult[];
}

interface SampleResult {
  timestamp: string;
  userId: string;
  query: string;
  responseTime: number;
  tokenUsage: number;
  satisfaction?: number;
  toolsCalled: string[];
  error: boolean;
}

// ── 데이터 ──
let experiments: Experiment[] = [];

export function initABTests() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      experiments = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
    }
  } catch {}
  const running = experiments.filter((e) => e.status === "running").length;
  logger.info(MOD, `🧪 A/B 테스트: ${experiments.length}개 (실행 중 ${running}개)`);
}

function save() {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(experiments, null, 2));
}

// ── 실험 생성 ──
export function createExperiment(params: {
  name: string; description: string; variants: Omit<Variant, "id">[];
  trafficSplit?: number[]; targetAgent?: string; minSamples?: number;
}): Experiment {
  const exp: Experiment = {
    id: `exp_${Date.now().toString(36)}`,
    name: params.name,
    description: params.description,
    status: "draft",
    createdAt: new Date().toISOString(),
    variants: params.variants.map((v, i) => ({ ...v, id: `v${i}` })),
    trafficSplit: params.trafficSplit || params.variants.map(() => Math.floor(100 / params.variants.length)),
    targetAgent: params.targetAgent,
    minSamples: params.minSamples || 50,
    metrics: {
      variants: params.variants.map((_, i) => ({
        variantId: `v${i}`, samples: 0, avgResponseTime: 0,
        avgSatisfaction: 0, avgTokenUsage: 0, toolCallRate: 0, errorRate: 0, results: [],
      })),
    },
  };

  experiments.push(exp);
  save();
  logger.info(MOD, `실험 생성: ${exp.name} (${exp.variants.length}개 variant)`);
  return exp;
}

// ── 실험 시작/중지 ──
export function startExperiment(expId: string): boolean {
  const exp = experiments.find((e) => e.id === expId);
  if (!exp || exp.status === "running") return false;
  exp.status = "running";
  exp.startedAt = new Date().toISOString();
  save();
  logger.info(MOD, `▶ 실험 시작: ${exp.name}`);
  return true;
}

export function stopExperiment(expId: string): boolean {
  const exp = experiments.find((e) => e.id === expId);
  if (!exp || exp.status !== "running") return false;
  exp.status = "completed";
  exp.completedAt = new Date().toISOString();
  save();
  logger.info(MOD, `⏹ 실험 종료: ${exp.name}`);
  return true;
}

// ── 트래픽 할당 (어떤 variant를 사용할지 결정) ──
export function assignVariant(expId: string, userId: string): Variant | null {
  const exp = experiments.find((e) => e.id === expId && e.status === "running");
  if (!exp) return null;

  // 결정적 해시 (같은 사용자는 항상 같은 variant)
  let hash = 0;
  const key = `${expId}:${userId}`;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash) + key.charCodeAt(i);
    hash |= 0;
  }
  const bucket = Math.abs(hash) % 100;

  let cumulative = 0;
  for (let i = 0; i < exp.variants.length; i++) {
    cumulative += exp.trafficSplit[i];
    if (bucket < cumulative) return exp.variants[i];
  }

  return exp.variants[0];
}

// ── 현재 실행 중인 실험에서 variant 가져오기 ──
export function getActiveVariant(agentType: string, userId: string): { expId: string; variant: Variant } | null {
  const running = experiments.filter((e) => e.status === "running");
  for (const exp of running) {
    if (exp.targetAgent && exp.targetAgent !== agentType) continue;
    const variant = assignVariant(exp.id, userId);
    if (variant) return { expId: exp.id, variant };
  }
  return null;
}

// ── 결과 기록 ──
export function recordResult(expId: string, variantId: string, result: Omit<SampleResult, "timestamp">) {
  const exp = experiments.find((e) => e.id === expId);
  if (!exp) return;

  const metrics = exp.metrics.variants.find((v) => v.variantId === variantId);
  if (!metrics) return;

  metrics.results.push({ ...result, timestamp: new Date().toISOString() });
  metrics.samples = metrics.results.length;

  // 평균 재계산
  const r = metrics.results;
  metrics.avgResponseTime = Math.round(r.reduce((s, x) => s + x.responseTime, 0) / r.length);
  metrics.avgTokenUsage = Math.round(r.reduce((s, x) => s + x.tokenUsage, 0) / r.length);
  metrics.toolCallRate = Math.round(r.filter((x) => x.toolsCalled.length > 0).length / r.length * 100);
  metrics.errorRate = Math.round(r.filter((x) => x.error).length / r.length * 100);

  const rated = r.filter((x) => x.satisfaction);
  metrics.avgSatisfaction = rated.length > 0
    ? Math.round(rated.reduce((s, x) => s + (x.satisfaction || 0), 0) / rated.length * 10) / 10
    : 0;

  // 자동 완료 체크
  const allDone = exp.metrics.variants.every((v) => v.samples >= exp.minSamples);
  if (allDone && exp.status === "running") {
    exp.status = "completed";
    exp.completedAt = new Date().toISOString();
    logger.info(MOD, `✅ 실험 자동 완료: ${exp.name} (최소 샘플 달성)`);
  }

  save();
}

// ── 실험 결과 분석 ──
export interface ExperimentAnalysis {
  experiment: { id: string; name: string; status: string };
  winner: { variantId: string; name: string; reason: string } | null;
  comparison: Array<{
    variantId: string; name: string; samples: number;
    avgResponseTime: number; avgSatisfaction: number; errorRate: number;
    score: number;
  }>;
  isSignificant: boolean;
  recommendation: string;
}

export function analyzeExperiment(expId: string): ExperimentAnalysis | null {
  const exp = experiments.find((e) => e.id === expId);
  if (!exp) return null;

  const comparison = exp.metrics.variants.map((m) => {
    const variant = exp.variants.find((v) => v.id === m.variantId);
    // 종합 점수: 만족도 40% + 속도 30% + 에러율 30%
    const satScore = m.avgSatisfaction / 5 * 40;
    const speedScore = Math.max(0, (1 - m.avgResponseTime / 10000)) * 30;
    const errorScore = (1 - m.errorRate / 100) * 30;
    return {
      variantId: m.variantId,
      name: variant?.name || m.variantId,
      samples: m.samples,
      avgResponseTime: m.avgResponseTime,
      avgSatisfaction: m.avgSatisfaction,
      errorRate: m.errorRate,
      score: Math.round((satScore + speedScore + errorScore) * 10) / 10,
    };
  }).sort((a, b) => b.score - a.score);

  const isSignificant = comparison.every((c) => c.samples >= 20);
  const winner = comparison.length >= 2 && isSignificant && comparison[0].score - comparison[1].score > 5
    ? { variantId: comparison[0].variantId, name: comparison[0].name, reason: `점수 ${comparison[0].score} vs ${comparison[1].score}` }
    : null;

  return {
    experiment: { id: exp.id, name: exp.name, status: exp.status },
    winner,
    comparison,
    isSignificant,
    recommendation: winner
      ? `"${winner.name}" variant가 우수합니다. 적용을 권장합니다.`
      : isSignificant
        ? "통계적으로 유의미한 차이가 없습니다. 추가 데이터가 필요합니다."
        : `최소 샘플 수 미달 (필요: ${exp.minSamples}). 실험을 계속 진행하세요.`,
  };
}

// ── 실험 목록 ──
export function listExperiments(): Array<Pick<Experiment, "id" | "name" | "status" | "createdAt"> & { totalSamples: number }> {
  return experiments.map((e) => ({
    id: e.id,
    name: e.name,
    status: e.status,
    createdAt: e.createdAt,
    totalSamples: e.metrics.variants.reduce((s, v) => s + v.samples, 0),
  }));
}
