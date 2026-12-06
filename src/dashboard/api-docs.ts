// src/dashboard/api-docs.ts
// 📖 OpenAPI 3.0 스펙 + Swagger UI
// /api/docs — 인터랙티브 API 테스트 페이지

import * as http from "http";

const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "기록이 AI 비서 API",
    version: "4.5.0",
    description: "국가기록원 기록관리교육센터 AI 비서 REST API",
    contact: { name: "기록관리교육센터", url: "https://archives.go.kr" },
    license: { name: "MIT" },
  },
  servers: [{ url: "http://localhost:3000", description: "로컬 개발" }],
  tags: [
    { name: "Status", description: "봇 상태 및 통계" },
    { name: "Admin", description: "관리자 기능" },
    { name: "Webhook", description: "외부 이벤트 수신" },
    { name: "Monitoring", description: "헬스체크 및 메트릭" },
  ],
  paths: {
    "/api/status": {
      get: { tags: ["Status"], summary: "봇 상태 조회", responses: { "200": { description: "봇 상태 + 통계", content: { "application/json": { schema: { type: "object", properties: {
        uptime: { type: "string" }, messages: { type: "number" }, services: { type: "object" },
      }}}}}}},
    },
    "/api/logs": {
      get: { tags: ["Status"], summary: "최근 로그", parameters: [
        { name: "lines", in: "query", schema: { type: "integer", default: 200 } },
      ], responses: { "200": { description: "로그 배열" } }},
    },
    "/api/logs/stream": {
      get: { tags: ["Status"], summary: "실시간 로그 (SSE)", responses: { "200": { description: "Server-Sent Events 스트림" } }},
    },
    "/api/admin/agents": {
      get: { tags: ["Admin"], summary: "에이전트 목록", responses: { "200": { description: "에이전트 배열", content: { "application/json": { schema: { type: "array", items: { type: "object", properties: {
        type: { type: "string" }, name: { type: "string" }, emoji: { type: "string" }, enabled: { type: "boolean" }, toolCount: { type: "number" },
      }}}}}}}},
    },
    "/api/admin/agents/{type}/toggle": {
      post: { tags: ["Admin"], summary: "에이전트 on/off", parameters: [
        { name: "type", in: "path", required: true, schema: { type: "string", enum: ["education","legal","document","media","general"] } },
      ], responses: { "200": { description: "토글 결과" } }},
    },
    "/api/admin/config": {
      get: { tags: ["Admin"], summary: "봇 설정 조회", responses: { "200": { description: "현재 설정" } }},
      post: { tags: ["Admin"], summary: "봇 설정 변경", requestBody: { content: { "application/json": { schema: { type: "object", properties: {
        maxTokens: { type: "integer" }, temperature: { type: "number" }, briefingEnabled: { type: "boolean" },
      }}}}}, responses: { "200": { description: "변경 결과" } }},
    },
    "/api/admin/law-db": {
      get: { tags: ["Admin"], summary: "법령 DB 상태", responses: { "200": { description: "법령/ChromaDB 상태" } }},
    },
    "/api/admin/law-db/rebuild": {
      post: { tags: ["Admin"], summary: "법령 DB 재구축", responses: { "200": { description: "재구축 시작" } }},
    },
    "/api/admin/stats/detailed": {
      get: { tags: ["Admin"], summary: "상세 통계", responses: { "200": { description: "에이전트+설정+DB 통합 통계" } }},
    },
    "/api/graph": {
      get: { tags: ["Knowledge Graph"], summary: "법령 지식그래프 데이터", parameters: [
        { name: "type", in: "query", required: false, schema: { type: "string", enum: ["law","article","keyword"] }, description: "노드 타입 필터" },
      ], responses: { "200": { description: "D3.js 시각화용 노드+링크 데이터", content: { "application/json": { schema: { type: "object", properties: {
        nodes: { type: "array" }, links: { type: "array" },
      }}}}}}},
    },
    "/webhook/{id}": {
      post: { tags: ["Webhook"], summary: "웹훅 이벤트 수신", parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string", enum: ["law-revision","riss-alert","education-system","github","custom"] } },
      ], requestBody: { content: { "application/json": { schema: { type: "object" } } }},
      responses: { "200": { description: "수신 확인" }, "401": { description: "서명 검증 실패" } }},
    },
    "/health": {
      get: { tags: ["Monitoring"], summary: "전체 헬스체크", responses: { "200": { description: "healthy/degraded", content: { "application/json": { schema: { type: "object", properties: {
        status: { type: "string", enum: ["healthy","degraded","unhealthy"] }, uptime: { type: "number" }, checks: { type: "array" },
      }}}}}, "503": { description: "unhealthy" } }},
    },
    "/health/live": {
      get: { tags: ["Monitoring"], summary: "Liveness probe", responses: { "200": { description: "OK" } }},
    },
    "/health/ready": {
      get: { tags: ["Monitoring"], summary: "Readiness probe", responses: { "200": { description: "READY" }, "503": { description: "NOT READY" } }},
    },
    "/metrics": {
      get: { tags: ["Monitoring"], summary: "Prometheus 메트릭", responses: { "200": { description: "text/plain 메트릭" } }},
    },
  },
};

function getSwaggerHTML(): string {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<title>📖 기록이 API 문서</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css">
<style>body{margin:0}.topbar{display:none!important}</style>
</head><body>
<div id="swagger-ui"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js"></script>
<script>SwaggerUIBundle({spec:${JSON.stringify(OPENAPI_SPEC)},dom_id:'#swagger-ui',deepLinking:true,presets:[SwaggerUIBundle.presets.apis],layout:'BaseLayout'})</script>
</body></html>`;
}

export function handleApiDocsRoute(req: http.IncomingMessage, res: http.ServerResponse, url: URL): boolean {
  if (url.pathname === "/api/docs") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.writeHead(200);
    res.end(getSwaggerHTML());
    return true;
  }
  if (url.pathname === "/api/docs/spec" || url.pathname === "/api/openapi.json") {
    res.setHeader("Content-Type", "application/json");
    res.writeHead(200);
    res.end(JSON.stringify(OPENAPI_SPEC, null, 2));
    return true;
  }
  return false;
}
