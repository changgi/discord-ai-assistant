// src/workflow/engine.ts
// ⚡ 워크플로우 엔진
// n8n/Zapier 스타일 다단계 작업 체인 + 조건부 분기

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Workflow";
const DATA_PATH = path.join(process.cwd(), "data", "workflows.json");

// ── 노드 타입 ──
export type NodeType = "trigger" | "action" | "condition" | "delay" | "transform" | "output";

export interface WorkflowNode {
  id: string;
  type: NodeType;
  name: string;
  config: Record<string, any>;
  next?: string[];          // 다음 노드 ID (condition은 [trueId, falseId])
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  createdAt: string;
  nodes: WorkflowNode[];
  trigger: TriggerConfig;
  runCount: number;
  lastRunAt?: string;
}

interface TriggerConfig {
  type: "cron" | "webhook" | "keyword" | "event";
  value: string;
}

interface RunContext {
  data: Record<string, any>;
  logs: string[];
  startedAt: number;
}

// ── 데이터 ──
let workflows: Workflow[] = [];

export function initWorkflows() {
  try {
    if (fs.existsSync(DATA_PATH)) workflows = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  } catch {}

  if (workflows.length === 0) createBuiltinWorkflows();
  logger.info(MOD, `⚡ 워크플로우: ${workflows.length}개 (활성 ${workflows.filter(w => w.enabled).length}개)`);
}

function save() {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(workflows, null, 2));
}

// ── 워크플로우 실행 ──
export async function executeWorkflow(workflowId: string, initialData: Record<string, any> = {}): Promise<{ success: boolean; logs: string[]; data: any }> {
  const wf = workflows.find(w => w.id === workflowId);
  if (!wf) return { success: false, logs: ["워크플로우 없음"], data: null };
  if (!wf.enabled) return { success: false, logs: ["비활성 워크플로우"], data: null };

  const ctx: RunContext = { data: { ...initialData }, logs: [], startedAt: Date.now() };
  ctx.logs.push(`▶ 시작: ${wf.name}`);

  try {
    // 첫 번째 노드부터 실행
    const startNode = wf.nodes[0];
    if (startNode) await executeNode(wf, startNode, ctx);

    wf.runCount++;
    wf.lastRunAt = new Date().toISOString();
    save();

    ctx.logs.push(`✅ 완료 (${Date.now() - ctx.startedAt}ms)`);
    return { success: true, logs: ctx.logs, data: ctx.data };
  } catch (e: any) {
    ctx.logs.push(`❌ 오류: ${e.message}`);
    return { success: false, logs: ctx.logs, data: ctx.data };
  }
}

async function executeNode(wf: Workflow, node: WorkflowNode, ctx: RunContext) {
  ctx.logs.push(`→ [${node.type}] ${node.name}`);

  switch (node.type) {
    case "trigger":
      // 트리거는 이미 발동됨
      break;

    case "action":
      await executeAction(node, ctx);
      break;

    case "condition":
      const result = evaluateCondition(node.config, ctx.data);
      ctx.logs.push(`  조건: ${node.config.field} ${node.config.operator} ${node.config.value} → ${result}`);
      const nextId = result ? node.next?.[0] : node.next?.[1];
      if (nextId) {
        const nextNode = wf.nodes.find(n => n.id === nextId);
        if (nextNode) await executeNode(wf, nextNode, ctx);
      }
      return; // condition은 자체적으로 분기

    case "delay":
      const ms = (node.config.seconds || 1) * 1000;
      ctx.logs.push(`  대기: ${node.config.seconds}초`);
      await new Promise(r => setTimeout(r, Math.min(ms, 30000)));
      break;

    case "transform":
      executeTransform(node, ctx);
      break;

    case "output":
      ctx.logs.push(`  출력: ${JSON.stringify(ctx.data).slice(0, 200)}`);
      break;
  }

  // 다음 노드 실행
  if (node.next?.[0]) {
    const nextNode = wf.nodes.find(n => n.id === node.next![0]);
    if (nextNode) await executeNode(wf, nextNode, ctx);
  }
}

async function executeAction(node: WorkflowNode, ctx: RunContext) {
  const action = node.config.action;
  switch (action) {
    case "law_search":
      const { searchLaw } = await import("../services/law-vector-db");
      const results = searchLaw(ctx.data.query || node.config.query, 3);
      ctx.data.lawResults = results;
      ctx.logs.push(`  법령 검색: ${results.length}건`);
      break;

    case "send_notification":
      const { sendNotification } = await import("../services/notification-service");
      await sendNotification({
        title: node.config.title || "워크플로우 알림",
        message: interpolate(node.config.message || "", ctx.data),
        channel: node.config.channel || "discord",
        priority: node.config.priority || "normal",
      });
      ctx.logs.push(`  알림 발송: ${node.config.channel}`);
      break;

    case "fetch_calendar":
      try {
        const { calendarListEvents } = await import("../services/google-service");
        const now = new Date();
        const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        const events = await calendarListEvents(now.toISOString(), weekLater.toISOString(), 10);
        ctx.data.calendarEvents = events;
        ctx.data.calendarNote = `${events.length}건의 일정 조회 완료`;
        ctx.logs.push(`  캘린더 조회: ${events.length}건`);
      } catch (calErr: any) {
        ctx.data.calendarEvents = [];
        ctx.data.calendarNote = `캘린더 조회 실패: ${calErr.message}`;
        ctx.logs.push(`  캘린더 조회 실패: ${calErr.message}`);
      }
      break;

    case "set_variable":
      ctx.data[node.config.key] = interpolate(node.config.value, ctx.data);
      break;

    default:
      ctx.logs.push(`  알 수 없는 액션: ${action}`);
  }
}

function evaluateCondition(config: Record<string, any>, data: Record<string, any>): boolean {
  const field = data[config.field];
  const value = config.value;
  switch (config.operator) {
    case "eq": return field === value;
    case "neq": return field !== value;
    case "gt": return Number(field) > Number(value);
    case "lt": return Number(field) < Number(value);
    case "contains": return String(field).includes(String(value));
    case "exists": return field !== undefined && field !== null;
    default: return false;
  }
}

function executeTransform(node: WorkflowNode, ctx: RunContext) {
  const transform = node.config.transform;
  switch (transform) {
    case "extract_keywords":
      const text = ctx.data[node.config.source] || "";
      ctx.data.keywords = text.split(/[\s,]+/).filter((w: string) => w.length > 1).slice(0, 10);
      break;
    case "count":
      ctx.data.count = Array.isArray(ctx.data[node.config.source]) ? ctx.data[node.config.source].length : 0;
      break;
    case "format":
      ctx.data.formatted = interpolate(node.config.template, ctx.data);
      break;
  }
}

function interpolate(template: string, data: Record<string, any>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(data[key] ?? ""));
}

// ── CRUD ──
export function createWorkflow(params: Omit<Workflow, "id" | "createdAt" | "runCount" | "lastRunAt">): Workflow {
  const wf: Workflow = { ...params, id: `wf_${Date.now().toString(36)}`, createdAt: new Date().toISOString(), runCount: 0 };
  workflows.push(wf);
  save();
  return wf;
}

export function listWorkflows() {
  return workflows.map(({ nodes, ...rest }) => ({ ...rest, nodeCount: nodes.length }));
}

export function getWorkflow(id: string) { return workflows.find(w => w.id === id); }
export function toggleWorkflow(id: string) {
  const wf = workflows.find(w => w.id === id);
  if (wf) { wf.enabled = !wf.enabled; save(); return true; }
  return false;
}
export function deleteWorkflow(id: string) {
  const idx = workflows.findIndex(w => w.id === id);
  if (idx >= 0) { workflows.splice(idx, 1); save(); return true; }
  return false;
}

// ── 키워드 트리거 체크 ──
export function checkKeywordTriggers(message: string): Workflow[] {
  return workflows.filter(w => w.enabled && w.trigger.type === "keyword" && message.includes(w.trigger.value));
}

// ── 내장 워크플로우 ──
function createBuiltinWorkflows() {
  workflows = [
    {
      id: "wf_law_alert", name: "법령 질문 자동 기록", description: "법령 관련 질문 시 자동 로깅 + 통계",
      enabled: true, createdAt: new Date().toISOString(), runCount: 0,
      trigger: { type: "keyword", value: "법" },
      nodes: [
        { id: "n1", type: "trigger", name: "법령 키워드 감지", config: {}, next: ["n2"] },
        { id: "n2", type: "action", name: "법령 검색", config: { action: "law_search" }, next: ["n3"] },
        { id: "n3", type: "condition", name: "결과 있는지?", config: { field: "lawResults", operator: "exists", value: true }, next: ["n4", "n5"] },
        { id: "n4", type: "output", name: "결과 전달", config: {} },
        { id: "n5", type: "action", name: "검색 실패 알림", config: { action: "send_notification", title: "법령 검색 실패", message: "질문: {{query}}", channel: "discord", priority: "low" } },
      ],
    },
    {
      id: "wf_education_reminder", name: "교육 마감 리마인더", description: "교육 신청 마감 D-3 자동 알림",
      enabled: true, createdAt: new Date().toISOString(), runCount: 0,
      trigger: { type: "cron", value: "0 9 * * *" },
      nodes: [
        { id: "n1", type: "trigger", name: "매일 09:00", config: {}, next: ["n2"] },
        { id: "n2", type: "action", name: "일정 조회", config: { action: "fetch_calendar" }, next: ["n3"] },
        { id: "n3", type: "action", name: "마감 알림 발송", config: { action: "send_notification", title: "📅 교육 마감 알림", message: "마감 임박 교육과정을 확인하세요.", channel: "all", priority: "high" } },
      ],
    },
  ];
  save();
}
