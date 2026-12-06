// scripts/generate-api-docs.ts
// OpenAPI/Swagger 스펙 자동 생성

import * as fs from "fs";
import * as path from "path";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "기록이 AI 비서 API",
    description: "국가기록원 기록관리교육센터 AI 비서 REST API",
    version: "6.0.0",
    contact: { name: "기록관리교육센터" },
  },
  servers: [
    { url: "http://localhost:3000", description: "개발 서버" },
  ],
  paths: {
    "/health": {
      get: { summary: "헬스체크", tags: ["시스템"], responses: { "200": { description: "정상", content: { "application/json": { schema: { type: "object", properties: { status: { type: "string" }, uptime: { type: "number" }, version: { type: "string" } } } } } } } },
    },
    "/metrics": {
      get: { summary: "Prometheus 메트릭", tags: ["시스템"], responses: { "200": { description: "메트릭 텍스트" } } },
    },
    "/api/cost": {
      get: { summary: "비용 통계", tags: ["비용"], responses: { "200": { description: "API 비용 현황" } } },
    },
    "/api/feedback": {
      post: { summary: "피드백 제출", tags: ["피드백"], requestBody: { content: { "application/json": { schema: { type: "object", properties: { rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string" } } } } } }, responses: { "200": { description: "제출 완료" } } },
    },
    "/api/v3/overview": {
      get: { summary: "통합 대시보드 개요", tags: ["대시보드"], responses: { "200": { description: "시스템+비용+알림+교육+퀴즈 통합 데이터" } } },
    },
    "/api/v3/transfer/calculate": {
      get: { summary: "이관 기한 계산", tags: ["이관"], parameters: [
        { name: "year", in: "query", required: true, schema: { type: "integer" }, description: "생산연도" },
        { name: "period", in: "query", required: true, schema: { type: "string", enum: ["1년","3년","5년","10년","30년","준영구","영구"] }, description: "보존기간" },
      ], responses: { "200": { description: "이관 계산 결과" } } },
    },
    "/api/v3/checklist/{type}": {
      get: { summary: "업무 체크리스트", tags: ["체크리스트"], parameters: [
        { name: "type", in: "path", required: true, schema: { type: "string", enum: ["monthly","quarterly","annual"] } },
        { name: "month", in: "query", schema: { type: "integer" } },
      ], responses: { "200": { description: "체크리스트 내용" } } },
    },
    "/api/v3/quiz/generate": {
      get: { summary: "퀴즈 출제", tags: ["퀴즈"], parameters: [
        { name: "difficulty", in: "query", schema: { type: "string", enum: ["초급","중급","고급"] } },
        { name: "category", in: "query", schema: { type: "string" } },
        { name: "count", in: "query", schema: { type: "integer", default: 5 } },
      ], responses: { "200": { description: "퀴즈 문제 목록" } } },
    },
    "/api/v3/quiz/grade": {
      post: { summary: "퀴즈 채점", tags: ["퀴즈"], requestBody: { content: { "application/json": { schema: { type: "object", properties: { questionId: { type: "string" }, selected: { type: "integer" } } } } } }, responses: { "200": { description: "채점 결과 + 해설" } } },
    },
    "/api/v3/alerts": {
      get: { summary: "알림 이력", tags: ["알림"], responses: { "200": { description: "이관 알림 목록" } } },
    },
    "/kakao/chat": {
      post: { summary: "카카오톡 스킬서버", tags: ["카카오톡"], description: "카카오 i 오픈빌더 스킬 연동", responses: { "200": { description: "카카오 응답 JSON" } } },
    },
  },
  tags: [
    { name: "시스템", description: "헬스체크, 메트릭" },
    { name: "비용", description: "API 비용 모니터링" },
    { name: "대시보드", description: "통합 대시보드" },
    { name: "이관", description: "이관 기한 계산" },
    { name: "체크리스트", description: "업무 체크리스트" },
    { name: "퀴즈", description: "법령 퀴즈" },
    { name: "알림", description: "이관 알림" },
    { name: "피드백", description: "사용자 피드백" },
    { name: "카카오톡", description: "카카오톡 연동" },
  ],
};

const outputPath = path.join(process.cwd(), "docs", "openapi.json");
const dir = path.dirname(outputPath);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(spec, null, 2));
console.log(`✅ OpenAPI 스펙 생성: ${outputPath}`);
console.log(`  엔드포인트: ${Object.keys(spec.paths).length}개`);
console.log(`  태그: ${spec.tags.length}개`);
