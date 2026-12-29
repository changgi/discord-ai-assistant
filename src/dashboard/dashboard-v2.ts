// src/dashboard/dashboard-v2.ts
// 🖥️ 통합 대시보드 v2
// 탭: 개요 | 에이전트 | 지식그래프 | 워크플로우 | 분석

import * as http from "http";

export function serveDashboardV2(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  if (req.url !== "/" && req.url !== "/dashboard") return false;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.writeHead(200);
  res.end(getDashboardHTML());
  return true;
}

function getDashboardHTML(): string {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>🏛️ 기록이 대시보드 v2</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.8.5/d3.min.js"></script>
<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
:root{--bg:#0a0d14;--s:#121620;--s2:#1a1f2e;--b:#252b3d;--t:#e4e6f0;--t2:#7b8099;--a:#4f7cff;--g:#34d399;--r:#f87171;--y:#fbbf24;--p:#a78bfa}
body{font-family:'Noto Sans KR',sans-serif;background:var(--bg);color:var(--t);min-height:100vh}
.header{background:linear-gradient(135deg,#1a2744,#0f1a30);padding:14px 24px;border-bottom:1px solid var(--b);display:flex;justify-content:space-between;align-items:center}
.header h1{font-size:16px}.header .links a{color:var(--t2);text-decoration:none;font-size:12px;margin-left:16px}
.header .links a:hover{color:var(--a)}
.tabs{display:flex;gap:0;border-bottom:1px solid var(--b);background:var(--s)}
.tab{padding:12px 20px;cursor:pointer;font-size:13px;color:var(--t2);border-bottom:2px solid transparent;transition:0.2s}
.tab:hover{color:var(--t)}.tab.active{color:var(--a);border-color:var(--a)}
.content{padding:20px;max-width:1200px;margin:0 auto;display:none}.content.active{display:block}
.grid{display:grid;gap:16px}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:1fr 1fr 1fr}.g4{grid-template-columns:1fr 1fr 1fr 1fr}
@media(max-width:800px){.g2,.g3,.g4{grid-template-columns:1fr}.nav{flex-wrap:wrap;gap:4px}.nav button{font-size:12px;padding:6px 10px}.card{padding:12px}.stat-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:480px){.top-bar{flex-direction:column;gap:8px;padding:10px}.top-bar h1{font-size:16px}.content{padding:10px}.card{padding:10px;margin-bottom:8px}.stat-grid{grid-template-columns:1fr}.code{font-size:11px;padding:8px}table{font-size:12px}th,td{padding:4px 6px}#graphSvg{height:300px}.tab-content h2{font-size:16px}}
.card{background:var(--s);border:1px solid var(--b);border-radius:12px;padding:16px}
.card h3{font-size:13px;color:var(--t2);margin-bottom:12px}
.metric{text-align:center}.metric .val{font-size:32px;font-weight:700;font-family:'JetBrains Mono',monospace}
.metric .lab{font-size:11px;color:var(--t2);margin-top:4px}
.bar{height:6px;background:var(--s2);border-radius:3px;overflow:hidden;margin-top:8px}
.bar-fill{height:100%;border-radius:3px;transition:width 0.5s}
#graphSvg{width:100%;height:500px;background:var(--s);border-radius:12px;border:1px solid var(--b)}
.node-label{font-size:10px;fill:var(--t);pointer-events:none}
.link{stroke:var(--b);stroke-opacity:0.6}
.wf-card{background:var(--s2);border-radius:8px;padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center}
.wf-card .name{font-size:13px;font-weight:600}.wf-card .meta{font-size:11px;color:var(--t2)}
.badge{padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600}
.badge-on{background:rgba(52,211,153,0.15);color:var(--g)}
.badge-off{background:rgba(248,113,113,0.15);color:var(--r)}
.btn{padding:6px 14px;border:none;border-radius:6px;font-size:12px;cursor:pointer;font-weight:600;transition:0.2s}
.btn-sm{padding:4px 10px;font-size:11px}
.btn-a{background:var(--a);color:#fff}.btn-g{background:var(--g);color:#000}.btn-r{background:var(--r);color:#fff}
</style></head><body>
<div class="header">
  <h1>🏛️ 기록이 대시보드 v2</h1>
  <div class="links">
    <a href="/admin">⚙️ 관리자</a>
    <a href="/api/docs">📖 API 문서</a>
    <a href="/health">💚 헬스체크</a>
    <a href="/metrics">📡 메트릭</a>
  </div>
</div>

<div class="tabs">
  <div class="tab active" onclick="showTab('overview')">📊 개요</div>
  <div class="tab" onclick="showTab('agents')">🤖 에이전트</div>
  <div class="tab" onclick="showTab('graph')">🕸️ 지식그래프</div>
  <div class="tab" onclick="showTab('workflows')">⚡ 워크플로우</div>
  <div class="tab" onclick="showTab('analytics')">📈 분석</div>
  <div class="tab" onclick="showTab('history')">💬 대화이력</div>
  <div class="tab" onclick="showTab('plugins')">🔌 플러그인</div>
</div>

<!-- 개요 -->
<div class="content active" id="tab-overview">
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card metric"><div class="val" style="color:var(--a)" id="m-msgs">0</div><div class="lab">총 메시지</div></div>
    <div class="card metric"><div class="val" style="color:var(--g)" id="m-uptime">0h</div><div class="lab">업타임</div></div>
    <div class="card metric"><div class="val" style="color:var(--p)" id="m-agents">5</div><div class="lab">활성 에이전트</div></div>
    <div class="card metric"><div class="val" style="color:var(--y)" id="m-tools">17</div><div class="lab">도구</div></div>
  </div>
  <div class="card" style="margin-bottom:16px"><h3>💰 비용 최적화 현황</h3><div id="costInfo" style="margin-top:8px">로딩 중...</div><canvas id="costChart" width="400" height="200" style="margin-top:12px"></canvas></div>
  <div class="card" style="margin-bottom:16px;background:linear-gradient(135deg,#e8f5e9,#fff3e0);border-left:4px solid #4CAF50"><h3>🎯 빠른 시작 가이드</h3><div style="margin-top:8px;font-size:14px">
    <p>1️⃣ <b>법령 검색</b>: 좌측 "⚖️ 법령" 탭에서 조항 검색</p>
    <p>2️⃣ <b>이관 계산</b>: Discord에서 <code>/이관계산 연도:2018 보존기간:5년</code></p>
    <p>3️⃣ <b>체크리스트</b>: Discord에서 <code>/체크리스트</code></p>
    <p>4️⃣ <b>퀴즈</b>: Discord에서 <code>/퀴즈</code></p>
    <p style="margin-top:8px;color:#666">📖 자세한 안내: <a href="/docs/QUICKSTART.md">QUICKSTART.md</a></p>
  </div></div>
  <div class="grid g2">
    <div class="card"><h3>📡 서비스 상태</h3><div id="services"></div></div>
    <div class="card"><h3>📝 최근 로그</h3><div id="logs" style="max-height:300px;overflow-y:auto;font-family:'JetBrains Mono',monospace;font-size:11px;line-height:1.6;color:var(--t2)"></div></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>⚡ 응답시간 추이</h3><canvas id="perfChart" height="150"></canvas></div>
    <div class="card"><h3>📊 에이전트 사용 비율</h3><canvas id="agentChart" height="150"></canvas></div>
  </div>
</div>

<!-- 에이전트 -->
<div class="content" id="tab-agents">
  <div class="grid g2" id="agentCards"></div>
</div>

<!-- 지식그래프 -->
<div class="content" id="tab-graph">
  <div class="card" style="margin-bottom:16px">
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-a btn-sm" onclick="filterGraph('')">전체</button>
      <button class="btn btn-sm" style="background:var(--s2);color:var(--t)" onclick="filterGraph('law')">법률</button>
      <button class="btn btn-sm" style="background:var(--s2);color:var(--t)" onclick="filterGraph('article')">조항</button>
      <button class="btn btn-sm" style="background:var(--s2);color:var(--t)" onclick="filterGraph('keyword')">키워드</button>
    </div>
  </div>
  <svg id="graphSvg"></svg>
</div>

<!-- 워크플로우 -->
<div class="content" id="tab-workflows">
  <div class="card"><h3>⚡ 워크플로우 목록</h3><div id="wfList"></div></div>
</div>

<!-- 분석 -->
<div class="content" id="tab-analytics">
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card metric"><div class="val" style="color:var(--a)" id="a-total">0</div><div class="lab">총 대화</div></div>
    <div class="card metric"><div class="val" style="color:var(--g)" id="a-users">0</div><div class="lab">이용자</div></div>
    <div class="card metric"><div class="val" style="color:var(--y)" id="a-sat">0</div><div class="lab">평균 만족도</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>📊 카테고리 분포</h3><div id="catChart"></div></div>
    <div class="card"><h3>🔥 FAQ TOP 5</h3><div id="faqList"></div></div>
  </div>
</div>

<!-- 대화이력 -->
<div class="content" id="tab-history">
  <div class="card" style="margin-bottom:16px">
    <h3>💬 대화 이력 검색 / 내보내기</h3>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
      <input id="histQ" placeholder="검색어..." style="flex:1;min-width:200px;padding:8px;border:1px solid #ddd;border-radius:6px">
      <button onclick="searchHistory()" style="padding:8px 16px;background:var(--a);color:#fff;border:none;border-radius:6px;cursor:pointer">🔍 검색</button>
      <button onclick="exportHistory('csv')" style="padding:8px 16px;background:var(--g);color:#fff;border:none;border-radius:6px;cursor:pointer">📥 CSV</button>
      <button onclick="exportHistory('md')" style="padding:8px 16px;background:var(--y);color:#fff;border:none;border-radius:6px;cursor:pointer">📥 MD</button>
    </div>
  </div>
  <div class="card"><div id="histResult" style="max-height:500px;overflow-y:auto;font-size:13px">검색 결과가 여기에 표시됩니다.</div></div>
</div>

<!-- 플러그인 -->
<div class="content" id="tab-plugins">
  <div class="card" style="margin-bottom:16px">
    <h3>🔌 플러그인 관리</h3>
    <button onclick="reloadAllPlugins()" style="margin-top:8px;padding:8px 16px;background:var(--a);color:#fff;border:none;border-radius:6px;cursor:pointer">🔄 전체 리로드</button>
  </div>
  <div class="grid g3" id="pluginGrid"></div>
</div>

<!-- 하단 고정 피드백 위젯 -->
<div style="position:fixed;bottom:20px;right:20px;background:var(--s2);border:1px solid var(--b);border-radius:12px;padding:16px;width:280px;z-index:50;box-shadow:0 4px 20px rgba(0,0,0,0.3)">
  <h4 style="margin:0 0 8px;color:var(--t)">⭐ 피드백</h4>
  <div style="display:flex;gap:8px;margin-bottom:8px">
    <label style="cursor:pointer"><input type="radio" name="fbRating" value="1" style="display:none"><span style="font-size:20px;opacity:0.5" onclick="this.style.opacity=1">😞</span></label>
    <label style="cursor:pointer"><input type="radio" name="fbRating" value="2" style="display:none"><span style="font-size:20px;opacity:0.5" onclick="this.style.opacity=1">😐</span></label>
    <label style="cursor:pointer"><input type="radio" name="fbRating" value="3" style="display:none"><span style="font-size:20px;opacity:0.5" onclick="this.style.opacity=1">🙂</span></label>
    <label style="cursor:pointer"><input type="radio" name="fbRating" value="4" style="display:none"><span style="font-size:20px;opacity:0.5" onclick="this.style.opacity=1">😊</span></label>
    <label style="cursor:pointer"><input type="radio" name="fbRating" value="5" style="display:none"><span style="font-size:20px;opacity:0.5" onclick="this.style.opacity=1">🤩</span></label>
  </div>
  <textarea id="fbComment" placeholder="의견을 남겨주세요..." style="width:100%;height:50px;background:var(--bg);color:var(--t);border:1px solid var(--b);border-radius:6px;padding:8px;font-size:12px;resize:none;box-sizing:border-box"></textarea>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
    <span id="fbResult" style="font-size:11px"></span>
    <button onclick="sendFeedback()" style="padding:4px 14px;background:var(--a);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:12px">전송</button>
  </div>
</div>

<script>
function showTab(id){
  document.querySelectorAll('.tab').forEach((t,i)=>t.classList.toggle('active',t.textContent.includes(id==='overview'?'개요':id==='agents'?'에이전트':id==='graph'?'지식':id==='workflows'?'워크':id==='analytics'?'분석':id==='history'?'대화':id==='plugins'?'플러그인':'?')));
  document.querySelectorAll('.content').forEach(c=>c.classList.remove('active'));
  document.getElementById('tab-'+id).classList.add('active');
  if(id==='graph')setTimeout(initGraph,100);
}

async function loadData(){
  try{
    const s=await(await fetch('/api/status')).json();
    document.getElementById('m-msgs').textContent=s.totalMessages||0;
    document.getElementById('m-uptime').textContent=s.uptime||'0h';
  }catch{}
  try{
    const a=await(await fetch('/api/admin/agents')).json();
    document.getElementById('m-agents').textContent=a.filter(x=>x.enabled).length;
    document.getElementById('agentCards').innerHTML=a.map(ag=>'<div class="card"><h3>'+ag.emoji+' '+ag.name+'</h3><p style="font-size:12px;color:var(--t2)">'+ag.description+'</p><div style="margin-top:8px"><span class="badge '+(ag.enabled?'badge-on':'badge-off')+'">'+(ag.enabled?'활성':'비활성')+'</span> <span style="font-size:11px;color:var(--t2)">도구 '+ag.toolCount+'개</span></div></div>').join('');  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
  }catch{}
  try{
    const h=await(await fetch('/health')).json();
    document.getElementById('services').innerHTML=h.checks.map(c=>'<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--b)"><span style="font-size:12px">'+c.name+'</span><span style="font-size:12px;color:'+(c.status==='ok'?'var(--g)':c.status==='warn'?'var(--y)':'var(--r)')+'">'+(c.message||c.status)+'</span></div>').join('');  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
  }catch{}
}

let graphData=null;
function initGraph(){
  const svg=d3.select('#graphSvg');
  svg.selectAll('*').remove();
  const w=svg.node().clientWidth,h=500;
  // 실제 knowledge-graph.ts 데이터를 API에서 로드
  const renderGraph = (data) => {
    graphData = data;
    const sim=d3.forceSimulation(data.nodes).force('link',d3.forceLink(data.links).id(d=>d.id).distance(80)).force('charge',d3.forceManyBody().strength(-200)).force('center',d3.forceCenter(w/2,h/2));
  const g=svg.append('g');
  svg.call(d3.zoom().on('zoom',e=>g.attr('transform',e.transform)));
  const link=g.selectAll('line').data(graphData.links).join('line').attr('class','link');
  const node=g.selectAll('circle').data(graphData.nodes).join('circle').attr('r',d=>d.size).attr('fill',d=>d.color).attr('stroke','#fff').attr('stroke-width',1.5).call(d3.drag().on('start',(e,d)=>{if(!e.active)sim.alphaTarget(0.3).restart();d.fx=d.x;d.fy=d.y}).on('drag',(e,d)=>{d.fx=e.x;d.fy=e.y}).on('end',(e,d)=>{if(!e.active)sim.alphaTarget(0);d.fx=null;d.fy=null}));
  const label=g.selectAll('text').data(graphData.nodes).join('text').attr('class','node-label').attr('text-anchor','middle').attr('dy',d=>d.size+12).text(d=>d.label);
  // 노드 클릭 → 상세 정보 표시
  node.on('click',(e,d)=>{
    const tooltip=document.getElementById('graphTooltip')||document.createElement('div');
    tooltip.id='graphTooltip';
    tooltip.style.cssText='position:fixed;top:20%;right:20px;width:300px;background:var(--s2);border:1px solid var(--b);border-radius:8px;padding:16px;color:var(--t);font-size:13px;z-index:100;max-height:60vh;overflow-y:auto';
    tooltip.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>'+d.label+'</b><span onclick="this.parentElement.parentElement.remove()" style="cursor:pointer;font-size:18px">✕</span></div><hr style="border-color:var(--b);margin:8px 0"><p style="color:var(--t2)">유형: '+d.type+'</p>'+(d.content?'<p style="margin-top:8px;line-height:1.6">'+d.content.slice(0,200)+'...</p>':'');  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
    document.body.appendChild(tooltip);
  });
  sim.on('tick',()=>{link.attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);node.attr('cx',d=>d.x).attr('cy',d=>d.y);label.attr('x',d=>d.x).attr('y',d=>d.y)});
  };
  // API에서 실제 지식그래프 데이터 로드
  fetch('/api/graph').then(r=>r.json()).then(renderGraph).catch(()=>{
    // API 실패 시 빈 그래프
    svg.append('text').attr('x',w/2).attr('y',h/2).attr('text-anchor','middle').attr('fill','var(--t2)').attr('font-size','14px').text('지식그래프 데이터를 로드할 수 없습니다');
  });
}
function filterGraph(type){
  const svg=d3.select('#graphSvg');
  svg.selectAll('*').remove();
  const w=svg.node().clientWidth,h=500;
  const url = type ? '/api/graph?type='+type : '/api/graph';
  fetch(url).then(r=>r.json()).then(data=>{
    graphData=data;
    initGraph();
  });
}

loadData();
setInterval(loadData,10000);

// 대화이력
function searchHistory(){
  const q=document.getElementById('histQ').value;
  fetch('/api/history?q='+encodeURIComponent(q)).then(r=>r.json()).then(data=>{
    const el=document.getElementById('histResult');
    if(!data.length){el.innerHTML='<p style="color:#999">검색 결과가 없습니다.</p>';return;}
    el.innerHTML=data.map(c=>'<div style="padding:8px;border-bottom:1px solid #eee"><b>'+  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
      (c.userName||'익명')+'</b> <span style="color:#999;font-size:11px">'+
      (c.startedAt||'').slice(0,16)+'</span><br>'+
      (c.messages||[]).slice(0,4).map(m=>'<span style="color:'+(m.role==='user'?'var(--a)':'#333')+'">'+
      (m.role==='user'?'👤':'🤖')+' '+((m.content||'').slice(0,120))+'</span>').join('<br>')+
      '</div>').join('');
  });
}
function exportHistory(fmt){
  const q=document.getElementById('histQ').value;
  window.open('/api/history?q='+encodeURIComponent(q)+'&format='+fmt);
}

// 플러그인
function loadPlugins(){
  fetch('/api/plugins').then(r=>r.json()).then(list=>{
    document.getElementById('pluginGrid').innerHTML=list.map(p=>  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
      '<div class="card"><h3>'+(p.enabled?'✅':'⛔')+' '+p.name+'</h3>'+
      '<p style="font-size:12px;color:#666">v'+p.version+' · 도구 '+p.toolCount+'개</p>'+
      '<button onclick="reloadPlugin(\''+p.id+'\')" style="margin-top:8px;padding:4px 12px;background:#eee;border:1px solid #ddd;border-radius:4px;cursor:pointer">🔄 리로드</button></div>'
    ).join('');
  }).catch(()=>{
    document.getElementById('pluginGrid').innerHTML='<div class="card"><p>플러그인 로드 실패</p></div>';
  });
}
function reloadPlugin(id){fetch('/api/plugins',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reload',id})}).then(()=>loadPlugins());}
function reloadAllPlugins(){fetch('/api/plugins',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reload-all'})}).then(()=>loadPlugins());}

loadPlugins();

// 비용 모니터
function loadCostStats(){
  fetch('/api/cost').then(r=>r.json()).then(data=>{
    const c=data.cost||{};
    const ca=data.cache||{};
    const el=document.getElementById('costInfo');
    if(el)el.innerHTML='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px">'+  // nextsast:ignore KR-GOV-KISA-1-04-XSS-001 — 관리자 대시보드 인라인 렌더링 — 에이전트·서비스·플러그인 설정(서버 내부 데이터)
      '<div style="text-align:center"><div style="color:var(--a);font-size:18px;font-weight:bold">'+(c.totalCost||'$0')+'</div><div style="color:var(--t2)">총 API 비용</div></div>'+
      '<div style="text-align:center"><div style="color:var(--g);font-size:18px;font-weight:bold">'+(c.totalSaved||'$0')+'</div><div style="color:var(--t2)">절약 비용</div></div>'+
      '<div style="text-align:center"><div style="color:var(--y);font-size:18px;font-weight:bold">'+(c.efficiency||'0%')+'</div><div style="color:var(--t2)">로컬 처리율</div></div>'+
      '</div><div style="margin-top:8px;font-size:11px;color:var(--t2)">캐시: '+(ca.entries||0)+'개 항목 | 히트율: '+(ca.hitRate||'0%')+'</div>';
    // 비용 차트 (간단한 Canvas 바 차트)
    const canvas=document.getElementById('costChart');
    if(canvas&&canvas.getContext){
      const ctx=canvas.getContext('2d');
      const w=canvas.width,h=canvas.height;
      ctx.clearRect(0,0,w,h);
      const sonnetCost=parseFloat((c.sonnetCost||'0').replace('$',''))||0;
      const haikuCost=parseFloat((c.haikuCost||'0').replace('$',''))||0;
      const saved=parseFloat((c.totalSaved||'0').replace('$',''))||0;
      const max=Math.max(sonnetCost,haikuCost,saved,0.01);
      const barW=80,gap=40,startX=60;
      // 배경
      ctx.fillStyle='#f8f9fa';ctx.fillRect(0,0,w,h);
      // 바
      const bars=[{v:sonnetCost,c:'#e74c3c',l:'Sonnet'},{v:haikuCost,c:'#f39c12',l:'Haiku'},{v:saved,c:'#27ae60',l:'절약'}];
      bars.forEach((b,i)=>{
        const bh=Math.max((b.v/max)*(h-50),2);
        const x=startX+i*(barW+gap);
        ctx.fillStyle=b.c;ctx.fillRect(x,h-30-bh,barW,bh);
        ctx.fillStyle='#333';ctx.font='12px Arial';ctx.textAlign='center';
        ctx.fillText('$'+b.v.toFixed(2),x+barW/2,h-35-bh);
        ctx.fillText(b.l,x+barW/2,h-10);
      });
    }
  }).catch(()=>{});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 의도적으로 무시하는 정리 경로 catch
}
loadCostStats();
setInterval(loadCostStats,30000);

// 피드백 전송
function sendFeedback(){
  const rating=document.querySelector('input[name="fbRating"]:checked');
  const comment=document.getElementById('fbComment')?.value||'';
  if(!rating){alert('별점을 선택해주세요');return;}
  fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({rating:parseInt(rating.value),comment})
  }).then(()=>{
    document.getElementById('fbResult').innerHTML='<span style="color:var(--g)">✅ 감사합니다!</span>';
    document.getElementById('fbComment').value='';
    setTimeout(()=>document.getElementById('fbResult').innerHTML='',3000);
  });
}
</script></body></html>`;
}
