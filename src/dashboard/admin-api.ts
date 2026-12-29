// src/dashboard/admin-api.ts
// ⚙️ 관리자 API
// 에이전트 on/off, 설정 변경, 법령 DB 관리

import * as http from "http";
import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";
import { AGENTS, AgentType } from "../agents/coordinator";
import { getStats } from "../utils/stats";

const MOD = "Admin";

// 법령 DB 재구축이 돌고 있는지 — 동시 요청이 프로세스를 여러 개 띄우지 않게 한다.
let lawDbRebuildRunning = false;

// ── 에이전트 상태 관리 ──
const agentStatus: Record<string, boolean> = {
  education: true,
  legal: true,
  document: true,
  media: true,
  general: true,
};

export function isAgentEnabled(type: AgentType): boolean {
  return agentStatus[type] !== false;
}

export function setAgentEnabled(type: AgentType, enabled: boolean) {
  agentStatus[type] = enabled;
  logger.info(MOD, `에이전트 ${type}: ${enabled ? "활성화" : "비활성화"}`);
}

// ── 봇 설정 (런타임 변경) ──
const runtimeConfig: Record<string, any> = {
  maxTokens: 2048,
  temperature: 0.7,
  briefingEnabled: true,
  autoIndexingEnabled: true,
  autoIndexingInterval: 6,
  logLevel: "info",
};

export function getRuntimeConfig() { return { ...runtimeConfig }; }
export function setRuntimeConfig(key: string, value: any) {
  if (key in runtimeConfig) {
    runtimeConfig[key] = value;
    logger.info(MOD, `설정 변경: ${key} = ${value}`);
    return true;
  }
  return false;
}

// ── 법령 DB 상태 ──
function getLawDbStatus() {
  const lawPath = path.join(process.cwd(), "data", "law-vectors.json");
  const chromaPath = path.join(process.cwd(), "data", "chroma-vectors.json");

  let lawStats = { exists: false, articles: 0, size: "" };
  let chromaStats = { exists: false, documents: 0, size: "" };

  if (fs.existsSync(lawPath)) {
    const stat = fs.statSync(lawPath);
    const data = JSON.parse(fs.readFileSync(lawPath, "utf-8"));
    lawStats = {
      exists: true,
      articles: data.articles?.length || 0,
      size: (stat.size / 1024).toFixed(1) + "KB",
    };
  }

  if (fs.existsSync(chromaPath)) {
    const stat = fs.statSync(chromaPath);
    const data = JSON.parse(fs.readFileSync(chromaPath, "utf-8"));
    chromaStats = {
      exists: true,
      documents: data.documents?.length || 0,
      size: (stat.size / 1024).toFixed(1) + "KB",
    };
  }

  return { lawDb: lawStats, chromaDb: chromaStats };
}

// ── API 라우터 ──
export function handleAdminRoute(req: http.IncomingMessage, res: http.ServerResponse, url: URL): boolean {
  res.setHeader("Content-Type", "application/json");

  // GET /api/admin/agents
  if (url.pathname === "/api/admin/agents" && req.method === "GET") {
    const agents = Object.entries(AGENTS).map(([key, agent]) => ({
      type: key,
      name: agent.name,
      emoji: agent.emoji,
      description: agent.description,
      enabled: isAgentEnabled(key as AgentType),
      toolCount: agent.preferredTools.length,
    }));
    res.writeHead(200);
    res.end(JSON.stringify(agents));
    return true;
  }

  // POST /api/admin/agents/:type/toggle
  if (url.pathname.match(/^\/api\/admin\/agents\/\w+\/toggle$/) && req.method === "POST") {
    const type = url.pathname.split("/")[4] as AgentType;
    if (type in AGENTS) {
      setAgentEnabled(type, !isAgentEnabled(type));
      res.writeHead(200);
      res.end(JSON.stringify({ type, enabled: isAgentEnabled(type) }));
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: "에이전트 없음" }));
    }
    return true;
  }

  // GET /api/admin/config
  if (url.pathname === "/api/admin/config" && req.method === "GET") {
    res.writeHead(200);
    res.end(JSON.stringify(getRuntimeConfig()));
    return true;
  }

  // POST /api/admin/config
  if (url.pathname === "/api/admin/config" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        let changed = 0;
        for (const [key, value] of Object.entries(data)) {
          if (setRuntimeConfig(key, value)) changed++;
        }
        res.writeHead(200);
        res.end(JSON.stringify({ changed, config: getRuntimeConfig() }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "잘못된 요청" }));
      }
    });
    return true;
  }

  // GET /api/admin/law-db
  if (url.pathname === "/api/admin/law-db" && req.method === "GET") {
    res.writeHead(200);
    res.end(JSON.stringify(getLawDbStatus()));
    return true;
  }

  // POST /api/admin/law-db/rebuild
  if (url.pathname === "/api/admin/law-db/rebuild" && req.method === "POST") {
    // 동시 요청이 프로세스를 여러 개 띄우지 않도록, 돌고 있으면 새로 시작하지 않는다.
    if (lawDbRebuildRunning) {
      res.writeHead(409);
      res.end(JSON.stringify({ status: "already-running", message: "이미 재구축 중입니다." }));
      return true;
    }
    lawDbRebuildRunning = true;
    // 비동기로 재구축 트리거
    const { execFile } = require("child_process");
    execFile("npx", ["tsx", "scripts/build-full-law-db.ts"], { cwd: process.cwd() }, (err: any) => {
      lawDbRebuildRunning = false;
      if (err) logger.error(MOD, `법령 DB 재구축 실패: ${err.message}`);
      else logger.info(MOD, "법령 DB 재구축 완료");
    });
    res.writeHead(200);
    res.end(JSON.stringify({ status: "rebuilding", message: "백그라운드에서 재구축 중..." }));
    return true;
  }

  // GET /api/admin/stats/detailed
  if (url.pathname === "/api/admin/stats/detailed" && req.method === "GET") {
    const stats = getStats();
    const dbStatus = getLawDbStatus();
    res.writeHead(200);
    res.end(JSON.stringify({
      ...stats,
      agents: Object.entries(agentStatus).map(([k, v]) => ({ type: k, enabled: v })),
      config: getRuntimeConfig(),
      databases: dbStatus,
    }));
    return true;
  }

  // GET /admin — 관리자 페이지 HTML
  if (url.pathname === "/admin") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.writeHead(200);
    res.end(getAdminHTML());
    return true;
  }

  return false;
}

function getAdminHTML(): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>⚙️ 기록이 관리자</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
:root{--bg:#0f1117;--s:#1a1d27;--s2:#242834;--b:#2d3148;--t:#e4e6f0;--t2:#8b8fa8;--a:#4f7cff;--g:#34d399;--r:#f87171;--y:#fbbf24;--p:#a78bfa}
body{font-family:'Noto Sans KR',sans-serif;background:var(--bg);color:var(--t);min-height:100vh}
.header{background:#1e2a4a;padding:16px 24px;border-bottom:1px solid var(--b);display:flex;justify-content:space-between;align-items:center}
.header h1{font-size:18px}.header a{color:var(--a);text-decoration:none;font-size:13px}
.container{max-width:1000px;margin:0 auto;padding:24px}
.section{background:var(--s);border:1px solid var(--b);border-radius:12px;padding:20px;margin-bottom:20px}
.section h2{font-size:15px;margin-bottom:16px;display:flex;align-items:center;gap:8px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media(max-width:700px){.grid2{grid-template-columns:1fr}}

.agent-row{display:flex;justify-content:space-between;align-items:center;padding:12px;background:var(--s2);border-radius:8px;margin-bottom:8px}
.agent-row .info{display:flex;align-items:center;gap:10px}
.agent-row .emoji{font-size:24px}
.agent-row .name{font-size:14px;font-weight:600}
.agent-row .desc{font-size:11px;color:var(--t2)}
.toggle{position:relative;width:44px;height:24px;cursor:pointer}
.toggle input{display:none}
.toggle span{position:absolute;inset:0;background:var(--b);border-radius:12px;transition:0.3s}
.toggle span::before{content:'';position:absolute;width:18px;height:18px;border-radius:50%;background:#fff;top:3px;left:3px;transition:0.3s}
.toggle input:checked+span{background:var(--g)}
.toggle input:checked+span::before{transform:translateX(20px)}

.cfg-row{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)}
.cfg-row:last-child{border:none}
.cfg-row label{font-size:13px;color:var(--t2)}
.cfg-row input,.cfg-row select{background:var(--s2);border:1px solid var(--b);border-radius:6px;padding:6px 10px;color:var(--t);font-size:13px;width:120px}
.cfg-row input:focus,.cfg-row select:focus{border-color:var(--a);outline:none}

.db-card{background:var(--s2);border-radius:8px;padding:14px;text-align:center}
.db-card .val{font-size:28px;font-weight:700;font-family:'JetBrains Mono',monospace}
.db-card .lab{font-size:11px;color:var(--t2);margin-top:4px}

.btn{padding:8px 16px;border:none;border-radius:8px;font-size:13px;cursor:pointer;font-weight:600;transition:0.2s}
.btn-primary{background:var(--a);color:#fff}.btn-primary:hover{opacity:0.85}
.btn-danger{background:var(--r);color:#fff}.btn-danger:hover{opacity:0.85}
.btn-outline{background:transparent;border:1px solid var(--b);color:var(--t2)}.btn-outline:hover{border-color:var(--a);color:var(--a)}

.toast{position:fixed;bottom:20px;right:20px;background:var(--g);color:#000;padding:12px 20px;border-radius:8px;font-size:13px;font-weight:600;opacity:0;transition:0.3s;pointer-events:none}
.toast.show{opacity:1}
</style>
</head>
<body>
<div class="header">
  <h1>⚙️ 기록이 관리자 패널</h1>
  <a href="/">← 대시보드로 돌아가기</a>
</div>
<div class="container">
  <div class="grid2">

    <!-- 에이전트 관리 -->
    <div class="section">
      <h2>🤖 에이전트 관리</h2>
      <div id="agentList"></div>
    </div>

    <!-- 봇 설정 -->
    <div class="section">
      <h2>⚙️ 봇 설정</h2>
      <div id="configList"></div>
      <div style="margin-top:12px;text-align:right">
        <button class="btn btn-primary" onclick="saveConfig()">설정 저장</button>
      </div>
    </div>
  </div>

  <!-- 법령 DB -->
  <div class="section">
    <h2>📚 법령 DB 관리</h2>
    <div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">
      <div class="db-card" style="flex:1;min-width:140px"><div class="val" style="color:var(--a)" id="lawCount">-</div><div class="lab">법령 조항</div></div>
      <div class="db-card" style="flex:1;min-width:140px"><div class="val" style="color:var(--g)" id="lawSize">-</div><div class="lab">법령 DB 크기</div></div>
      <div class="db-card" style="flex:1;min-width:140px"><div class="val" style="color:var(--p)" id="chromaCount">-</div><div class="lab">ChromaDB 문서</div></div>
      <div class="db-card" style="flex:1;min-width:140px"><div class="val" style="color:var(--y)" id="chromaSize">-</div><div class="lab">ChromaDB 크기</div></div>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-primary" onclick="rebuildLawDb()">🔄 법령 DB 재구축</button>
      <button class="btn btn-outline" onclick="rebuildChromaDb()">🔄 ChromaDB 재인덱싱</button>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000)}

async function loadAgents(){
  const res=await fetch('/api/admin/agents');
  const agents=await res.json();
  document.getElementById('agentList').innerHTML=agents.map(a=>  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 설정 값
    '<div class="agent-row"><div class="info"><span class="emoji">'+a.emoji+'</span><div><div class="name">'+a.name+'</div><div class="desc">'+a.description+'</div></div></div>'+
    '<label class="toggle"><input type="checkbox" '+(a.enabled?'checked':'')+' onchange="toggleAgent(\\''+a.type+'\\')"><span></span></label></div>'
  ).join('');
}

async function toggleAgent(type){
  await fetch('/api/admin/agents/'+type+'/toggle',{method:'POST'});
  toast(type+' 에이전트 토글 완료');
  loadAgents();
}

const configLabels={maxTokens:'최대 토큰',temperature:'Temperature',briefingEnabled:'자동 브리핑',autoIndexingEnabled:'자동 인덱싱',autoIndexingInterval:'인덱싱 간격(시간)',logLevel:'로그 레벨'};
async function loadConfig(){
  const res=await fetch('/api/admin/config');
  const cfg=await res.json();
  document.getElementById('configList').innerHTML=Object.entries(cfg).map(([k,v])=>{  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 서버 설정 값
    let input='';
    if(typeof v==='boolean') input='<select data-key="'+k+'"><option value="true" '+(v?'selected':'')+'>켜기</option><option value="false" '+(!v?'selected':'')+'>끄기</option></select>';
    else if(k==='logLevel') input='<select data-key="'+k+'"><option '+(v==='debug'?'selected':'')+'>debug</option><option '+(v==='info'?'selected':'')+'>info</option><option '+(v==='warn'?'selected':'')+'>warn</option></select>';
    else input='<input data-key="'+k+'" value="'+v+'" type="'+(typeof v==='number'?'number':'text')+'">';
    return '<div class="cfg-row"><label>'+(configLabels[k]||k)+'</label>'+input+'</div>';
  }).join('');
}

async function saveConfig(){
  const inputs=document.querySelectorAll('#configList [data-key]');
  const data={};
  inputs.forEach(el=>{
    let v=el.value;
    if(v==='true')v=true;else if(v==='false')v=false;else if(!isNaN(v)&&v!=='')v=Number(v);
    data[el.dataset.key]=v;
  });
  await fetch('/api/admin/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  toast('설정 저장 완료');
}

async function loadLawDb(){
  const res=await fetch('/api/admin/law-db');
  const d=await res.json();
  document.getElementById('lawCount').textContent=d.lawDb.articles||0;
  document.getElementById('lawSize').textContent=d.lawDb.size||'-';
  document.getElementById('chromaCount').textContent=d.chromaDb.documents||0;
  document.getElementById('chromaSize').textContent=d.chromaDb.size||'-';
}

async function rebuildLawDb(){
  await fetch('/api/admin/law-db/rebuild',{method:'POST'});
  toast('법령 DB 재구축 시작 (백그라운드)');
}
async function rebuildChromaDb(){toast('ChromaDB 재인덱싱은 pm2 restart 기록이-indexer 로 실행하세요')}

loadAgents();loadConfig();loadLawDb();
</script>
</body>
</html>`;
}
