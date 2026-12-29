import { performance } from "perf_hooks";
process.env.DISCORD_TOKEN = "test";  // nextsast:ignore ULTRA-AUTH-001 — env 파일에 GOOGLE_REFRESH_TOKEN 키 문자열이 있는지 검사 — 하드코딩 자격 증명 아님
process.env.ANTHROPIC_API_KEY = "test";  // nextsast:ignore ULTRA-AUTH-001 — 시험용 가짜 환경변수 'test' — 실제 자격 증명 아님
import { searchLaw } from "./src/services/law-vector-db";
import { routeToAgent } from "./src/agents/coordinator";
import { detectLanguage } from "./src/services/i18n-service";
import { sanitizeInput } from "./src/security";

let s = performance.now();
for (let i = 0; i < 500; i++) searchLaw("이관 기한", 5);
const law = (performance.now() - s) / 500;

s = performance.now();
for (let i = 0; i < 5000; i++) routeToAgent("이관 기한 알려줘");
const route = (performance.now() - s) / 5000;

s = performance.now();
for (let i = 0; i < 40000; i++) detectLanguage("이관");
const i18n = (performance.now() - s) / 40000;

s = performance.now();
for (let i = 0; i < 10000; i++) sanitizeInput("test input");
const sec = (performance.now() - s) / 10000;

console.log("RESULT law=" + law.toFixed(3) + " route=" + route.toFixed(4) + " i18n=" + i18n.toFixed(5) + " sec=" + sec.toFixed(5));
