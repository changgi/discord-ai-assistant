// scripts/generate-audit-report.ts
// 월간/분기 감사보고서를 DOCX로 자동 생성
// 사용법: npx tsx scripts/generate-audit-report.ts [--period monthly|quarterly]

import * as fs from "fs";
import * as path from "path";

async function main() {
  const period = process.argv.includes("--period")
    ? process.argv[process.argv.indexOf("--period") + 1]
    : "monthly";

  console.log(`📊 감사보고서 생성 (${period === "quarterly" ? "분기" : "월간"})`);

  // 데이터 수집
  const analyticsPath = path.join(process.cwd(), "data", "analytics.json");
  const auditLogPath = path.join(process.cwd(), "data", "audit.jsonl");
  const feedbackPath = path.join(process.cwd(), "data", "feedback.json");

  let analytics: any = { conversations: [] };
  let feedbackData: any = { entries: [] };
  let auditLogs: any[] = [];

  try { analytics = JSON.parse(fs.readFileSync(analyticsPath, "utf-8")); } catch {}
  try { feedbackData = JSON.parse(fs.readFileSync(feedbackPath, "utf-8")); } catch {}
  try {
    const lines = fs.readFileSync(auditLogPath, "utf-8").split("\n").filter(Boolean);
    auditLogs = lines.map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch {}

  const days = period === "quarterly" ? 90 : 30;
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  // 기간 내 데이터 필터
  const convs = (analytics.conversations || []).filter((c: any) => c.timestamp >= cutoff);
  const feedback = (feedbackData.entries || []).filter((f: any) => f.timestamp >= cutoff);
  const audits = auditLogs.filter(a => a.timestamp >= cutoff);

  // 통계 계산
  const totalConvs = convs.length;
  const avgResponseTime = totalConvs
    ? Math.round(convs.reduce((a: number, c: any) => a + (c.responseTime || 0), 0) / totalConvs)
    : 0;
  const avgRating = feedback.length
    ? (feedback.reduce((a: number, f: any) => a + f.rating, 0) / feedback.length).toFixed(2)
    : "N/A";

  // 에이전트별 사용량
  const agentCounts: Record<string, number> = {};
  for (const c of convs) {
    agentCounts[c.agentType || "general"] = (agentCounts[c.agentType || "general"] || 0) + 1;
  }

  // 도구 사용 빈도
  const toolCounts: Record<string, number> = {};
  for (const c of convs) {
    for (const t of (c.toolsUsed || [])) {
      toolCounts[t] = (toolCounts[t] || 0) + 1;
    }
  }
  const topTools = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);

  // 보안 이벤트
  const securityEvents = audits.filter(a => 
    a.event?.includes("auth") || a.event?.includes("rate_limit") || a.event?.includes("security")
  ).length;

  // 보고서 텍스트 생성
  const now = new Date();
  const periodLabel = period === "quarterly"
    ? `${now.getFullYear()}년 ${Math.ceil((now.getMonth() + 1) / 3)}분기`
    : `${now.getFullYear()}년 ${now.getMonth() + 1}월`;

  const report = `
# 기록이 AI 비서 — ${periodLabel} 감사보고서

생성일시: ${now.toISOString().slice(0, 19)}
대상기간: 최근 ${days}일

---

## 1. 이용 현황

| 항목 | 수치 |
|------|------|
| 총 대화 수 | ${totalConvs}건 |
| 평균 응답시간 | ${avgResponseTime}ms |
| 평균 만족도 | ${avgRating}/5.0 |
| 피드백 수 | ${feedback.length}건 |
| 감사 로그 | ${audits.length}건 |
| 보안 이벤트 | ${securityEvents}건 |

## 2. 에이전트별 사용량

${Object.entries(agentCounts).map(([k, v]) => `- ${k}: ${v}건`).join("\n") || "- 데이터 없음"}

## 3. 도구 사용 빈도 (Top 10)

${topTools.map(([k, v], i) => `${i + 1}. ${k}: ${v}회`).join("\n") || "- 데이터 없음"}

## 4. 보안 감사

- 총 감사 이벤트: ${audits.length}건
- 보안 관련 이벤트: ${securityEvents}건
- Rate Limit 초과: ${audits.filter(a => a.event?.includes("rate_limit")).length}건

## 5. 개선 사항

${feedback.filter((f: any) => f.rating <= 2).length > 0
  ? `- 낮은 만족도(1-2점) 피드백: ${feedback.filter((f: any) => f.rating <= 2).length}건 → 프롬프트 개선 검토 필요`
  : "- 특이사항 없음"}

---
🏛️ 국가기록원 기록관리교육센터 AI 비서 v4.7
`.trim();

  // 파일 저장
  const outputDir = path.join(process.cwd(), "data", "reports");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const fileName = `audit-report-${now.toISOString().slice(0, 10)}.md`;
  fs.writeFileSync(path.join(outputDir, fileName), report);
  console.log(`✅ 보고서 생성: data/reports/${fileName}`);
  console.log(`  대화: ${totalConvs}건 / 만족도: ${avgRating} / 보안: ${securityEvents}건`);
}

main().catch(console.error);
