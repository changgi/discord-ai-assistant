// src/plugins/plugin-manager.ts
// 🔌 플러그인 시스템
// 외부 개발자가 도구를 추가할 수 있는 플러그인 아키텍처
// JSON 매니페스트 + 핫 리로드 지원

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Plugin";
const PLUGINS_DIR = path.join(process.cwd(), "plugins");

// ── 플러그인 매니페스트 ──
export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  tools: PluginTool[];
  config?: Record<string, { type: string; description: string; default?: any; required?: boolean }>;
}

export interface PluginTool {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, any>;
    required?: string[];
  };
  handler: string; // 핸들러 함수명 (plugin.js 내)
}

export interface LoadedPlugin {
  manifest: PluginManifest;
  module: any;
  enabled: boolean;
  loadedAt: string;
  config: Record<string, any>;
}

// ── 플러그인 저장소 ──
const plugins = new Map<string, LoadedPlugin>();

// ── 초기화 ──
export function initPlugins() {
  if (!fs.existsSync(PLUGINS_DIR)) {
    fs.mkdirSync(PLUGINS_DIR, { recursive: true });
    // 예시 플러그인 생성
    createExamplePlugin();
  }

  // 기존 플러그인 로드
  const dirs = fs.readdirSync(PLUGINS_DIR).filter((d) =>
    fs.statSync(path.join(PLUGINS_DIR, d)).isDirectory()
  );

  for (const dir of dirs) {
    try { loadPlugin(dir); }
    catch (e: any) { logger.error(MOD, `플러그인 로드 실패 [${dir}]: ${e.message}`); }
  }

  logger.info(MOD, `🔌 플러그인 ${plugins.size}개 로드 완료`);
}

// ── 플러그인 로드 ──
export function loadPlugin(pluginId: string): boolean {
  const pluginDir = path.join(PLUGINS_DIR, pluginId);
  const manifestPath = path.join(pluginDir, "manifest.json");
  const handlerPath = path.join(pluginDir, "plugin.js");

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`manifest.json 없음: ${pluginDir}`);
  }

  const manifest: PluginManifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

  // 핸들러 로드
  let module: any = {};
  if (fs.existsSync(handlerPath)) {
    // 캐시 무효화 (핫 리로드)
    delete require.cache[require.resolve(handlerPath)];
    module = require(handlerPath);
  }

  // 설정 로드
  const configPath = path.join(pluginDir, "config.json");
  let config: Record<string, any> = {};
  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  }

  plugins.set(manifest.id, {
    manifest,
    module,
    enabled: true,
    loadedAt: new Date().toISOString(),
    config,
  });

  logger.info(MOD, `✅ 로드: ${manifest.name} v${manifest.version} (도구 ${manifest.tools.length}개)`);
  return true;
}

// ── 플러그인 언로드 ──
export function unloadPlugin(pluginId: string): boolean {
  if (plugins.delete(pluginId)) {
    logger.info(MOD, `🔌 언로드: ${pluginId}`);
    return true;
  }
  return false;
}

// ── 플러그인 핫 리로드 ──
export function reloadPlugin(pluginId: string): boolean {
  unloadPlugin(pluginId);
  return loadPlugin(pluginId);
}

// ── 전체 리로드 ──
export function reloadAllPlugins() {
  plugins.clear();
  initPlugins();
}

// ── 활성 플러그인의 도구 목록 ──
export function getPluginTools(): any[] {
  const tools: any[] = [];
  for (const [, plugin] of plugins) {
    if (!plugin.enabled) continue;
    for (const tool of plugin.manifest.tools) {
      tools.push({
        name: `plugin_${plugin.manifest.id}_${tool.name}`,
        description: `[${plugin.manifest.name}] ${tool.description}`,
        input_schema: tool.input_schema,
      });
    }
  }
  return tools;
}

// ── 플러그인 도구 실행 ──
export async function executePluginTool(fullToolName: string, args: any): Promise<string> {
  // plugin_<id>_<toolName> 파싱
  const match = fullToolName.match(/^plugin_(.+?)_(.+)$/);
  if (!match) return "잘못된 플러그인 도구명";

  const [, pluginId, toolName] = match;
  const plugin = plugins.get(pluginId);

  if (!plugin) return `플러그인 없음: ${pluginId}`;
  if (!plugin.enabled) return `플러그인 비활성: ${pluginId}`;

  const toolDef = plugin.manifest.tools.find((t) => t.name === toolName);
  if (!toolDef) return `도구 없음: ${toolName}`;

  const handler = plugin.module[toolDef.handler];
  if (typeof handler !== "function") return `핸들러 없음: ${toolDef.handler}`;

  try {
    const result = await handler(args, plugin.config);
    return typeof result === "string" ? result : JSON.stringify(result, null, 2);
  } catch (e: any) {
    logger.error(MOD, `플러그인 실행 오류 [${fullToolName}]: ${e.message}`);
    return `플러그인 오류: ${e.message}`;
  }
}

// ── 플러그인 목록 ──
export function listPlugins(): Array<{
  id: string; name: string; version: string; author: string;
  enabled: boolean; tools: number; loadedAt: string;
}> {
  return [...plugins.entries()].map(([id, p]) => ({
    id,
    name: p.manifest.name,
    version: p.manifest.version,
    author: p.manifest.author,
    enabled: p.enabled,
    tools: p.manifest.tools.length,
    loadedAt: p.loadedAt,
  }));
}

// ── 플러그인 활성화/비활성화 ──
export function togglePlugin(pluginId: string): boolean {
  const plugin = plugins.get(pluginId);
  if (!plugin) return false;
  plugin.enabled = !plugin.enabled;
  logger.info(MOD, `플러그인 ${pluginId}: ${plugin.enabled ? "활성화" : "비활성화"}`);
  return true;
}

// ── 예시 플러그인 생성 ──
function createExamplePlugin() {
  const dir = path.join(PLUGINS_DIR, "example-memo");
  fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({
    id: "example-memo",
    name: "메모 플러그인",
    version: "1.0.0",
    description: "간단한 메모 저장/검색 도구",
    author: "기록이 팀",
    tools: [
      {
        name: "save_memo",
        description: "메모를 저장합니다",
        input_schema: {
          type: "object",
          properties: { title: { type: "string", description: "메모 제목" }, content: { type: "string", description: "메모 내용" } },
          required: ["title", "content"],
        },
        handler: "saveMemo",
      },
      {
        name: "search_memo",
        description: "저장된 메모를 검색합니다",
        input_schema: {
          type: "object",
          properties: { query: { type: "string", description: "검색어" } },
          required: ["query"],
        },
        handler: "searchMemo",
      },
    ],
  }, null, 2));

  fs.writeFileSync(path.join(dir, "plugin.js"), `// 메모 플러그인
const fs = require("fs");
const path = require("path");
const MEMO_FILE = path.join(__dirname, "memos.json");

function loadMemos() {
  try { return JSON.parse(fs.readFileSync(MEMO_FILE, "utf-8")); } catch { return []; }
}

function saveMemos(memos) {
  fs.writeFileSync(MEMO_FILE, JSON.stringify(memos, null, 2));
}

exports.saveMemo = function(args) {
  const memos = loadMemos();
  memos.push({ title: args.title, content: args.content, date: new Date().toISOString() });
  saveMemos(memos);
  return "메모 저장 완료: " + args.title;
};

exports.searchMemo = function(args) {
  const memos = loadMemos();
  const results = memos.filter(m => m.title.includes(args.query) || m.content.includes(args.query));
  if (results.length === 0) return "검색 결과 없음";
  return results.map(m => m.title + ": " + m.content).join("\\n");
};
`);

  logger.info(MOD, "📝 예시 플러그인 생성: example-memo");
}
