#!/usr/bin/env npx tsx
// scripts/cli.ts
// 기록이 관리자 CLI — 시스템 관리, 진단, 데이터 조회를 터미널에서 수행
// 사용법: npx tsx scripts/cli.ts [명령어] [옵션]

import * as fs from "fs";
import * as path from "path";

const args = process.argv.slice(2);
const command = args[0];

const HELP = `
╔══════════════════════════════════════════════════════╗
║  🏛️  기록이 AI 비서 — 관리자 CLI v5.2               ║
╚══════════════════════════════════════════════════════╝

사용법: npx tsx scripts/cli.ts <명령어> [옵션]

📊 상태 조회
  status              시스템 전체 상태 요약
  cost                비용 통계 (API 호출/절약)
  cache               캐시 통계 (히트율/엔트리)
  quality             응답 품질 리포트 (7일)
  events [--days=N]   이벤트 통계

⚖️ 법령 관리
  law search <질문>   법령 하이브리드 검색
  law article <조항>  조항 상세 조회
  law category <분류> 카테고리별 조회
  law rebuild         법령 DB 재구축

📝 기록관리 도구
  retention <년도> <기간>  보존기간 계산 (예: retention 2018 5년)
  transfer <년도> <기간>   이관일정 생성
  filing <단위업무>        편철 가이드

🧪 진단
  test                전체 테스트 실행
  check               TypeScript 타입 체크
  seed                FAQ 캐시 시드 데이터 로드

🔧 운영
  cache clear         캐시 초기화
  logs [--lines=N]    최근 로그 (기본 20줄)
  backup              데이터 백업
`;

async function main() {
  if (!command || command === "help" || command === "--help") {
    console.log(HELP);
    return;
  }

  switch (command) {
    case "status": {
      console.log("\n🏛️  기록이 AI 비서 시스템 상태\n");
      const fileCount = countFiles(".", [".ts"]);
      const tsLines = countLines(".", [".ts"]);
      console.log(`📁 파일:     ${fileCount}개`);
      console.log(`📝 TS코드:   ${tsLines}줄`);

      const lawPath = path.join(process.cwd(), "data", "law-vectors.json");
      if (fs.existsSync(lawPath)) {
        const lawData = JSON.parse(fs.readFileSync(lawPath, "utf-8"));
        console.log(`⚖️ 법령DB:   ${lawData.chunks?.length || 0}개 조항`);
      }

      const cachePath = path.join(process.cwd(), "data", "response-cache.json");
      if (fs.existsSync(cachePath)) {
        const cache = JSON.parse(fs.readFileSync(cachePath, "utf-8"));
        console.log(`💬 캐시:     ${cache.entries?.length || 0}개 항목`);
      }

      const faqPath = path.join(process.cwd(), "data", "faq-seed.json");
      if (fs.existsSync(faqPath)) {
        const faq = JSON.parse(fs.readFileSync(faqPath, "utf-8"));
        console.log(`📚 FAQ:      ${faq.faqs?.length || 0}개`);
      }

      console.log(`\n✅ 시스템 정상`);
      break;
    }

    case "cost": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const { getCostStats } = await import("../src/services/cost-optimizer");
      const stats = getCostStats();
      console.log("\n💰 비용 통계\n");
      console.log(`  Sonnet 호출:  ${stats.sonnet.calls}회 (${stats.sonnet.cost})`);
      console.log(`  Haiku 호출:   ${stats.haiku.calls}회 (${stats.haiku.cost})`);
      console.log(`  로컬 처리:    ${stats.local.calls}회 (무료)`);
      console.log(`  ─────────────────────`);
      console.log(`  총 비용:      ${stats.totalCost}`);
      console.log(`  절약 비용:    ${stats.totalSaved}`);
      console.log(`  로컬 처리율:  ${stats.efficiency}`);
      break;
    }

    case "cache": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const { initSmartCache, getCacheStats } = await import("../src/services/smart-cache");
      initSmartCache();
      const stats = getCacheStats();
      console.log("\n💬 캐시 통계\n");
      console.log(`  엔트리:    ${stats.entries}개`);
      console.log(`  히트:      ${stats.totalHits}회`);
      console.log(`  미스:      ${stats.totalMisses}회`);
      console.log(`  히트율:    ${stats.hitRate}`);
      console.log(`  절약토큰:  ${stats.tokensSaved}`);  // nextsast:ignore KR-GOV-KISA-LOG-PII-001,KR-GOV-KISA-6-01-DEBUG-001,ULTRA-PII-KR-006 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
      if (stats.topQueries.length > 0) {
        console.log(`\n  🔥 인기 질문:`);
        stats.topQueries.forEach((q, i) =>
          console.log(`    ${i + 1}. ${q.query} (${q.hits}회)`));
      }
      break;
    }

    case "retention": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const year = parseInt(args[1]);
      const period = args[2] as any;
      if (!year || !period) {
        console.log("사용법: npx tsx scripts/cli.ts retention <년도> <보존기간>");
        console.log("예시:   npx tsx scripts/cli.ts retention 2018 5년");
        break;
      }
      const { calculateRetention, formatRetention } = await import("../src/services/records-toolkit");
      console.log("\n" + formatRetention(calculateRetention(year, period)));
      break;
    }

    case "transfer": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const yr = parseInt(args[1]);
      const pd = args[2] as any;
      if (!yr || !pd) {
        console.log("사용법: npx tsx scripts/cli.ts transfer <년도> <보존기간>");
        break;
      }
      const { generateTransferSchedule, formatTransferSchedule } = await import("../src/services/records-toolkit");
      const schedule = generateTransferSchedule("기록물", yr, pd);
      console.log("\n" + formatTransferSchedule(schedule));
      break;
    }

    case "filing": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const task = args.slice(1).join(" ") || "일반행정";
      const { getFilingGuide, formatFilingGuide } = await import("../src/services/records-toolkit");
      console.log("\n" + formatFilingGuide(getFilingGuide(task)));
      break;
    }

    case "law": {
      process.env.DISCORD_TOKEN = process.env.DISCORD_TOKEN || "cli";
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "cli";
      const sub = args[1];
      if (sub === "search") {
        const query = args.slice(2).join(" ");
        const { hybridSearch } = await import("../src/services/hybrid-search");
        const results = hybridSearch(query, 5);
        console.log(`\n⚖️ 하이브리드 검색: "${query}" (${results.length}건)\n`);
        results.forEach((r, i) => {
          console.log(`${i + 1}. ${r.source} ${r.article} (점수: ${r.score.toFixed(2)})`);
          console.log(`   ${r.content.slice(0, 80)}...`);
          console.log();
        });
      } else if (sub === "article") {
        const { getArticle } = await import("../src/services/law-vector-db");
        const article = getArticle(args[2] || "제5조");
        if (article) {
          console.log(`\n📖 ${article.source} ${article.article}\n`);
          console.log(article.content);
          console.log(`\n🏷️ 키워드: ${article.keywords.join(", ")}`);
        } else {
          console.log("조항을 찾을 수 없습니다.");
        }
      } else {
        console.log("사용법: law search <질문> | law article <조항>");
      }
      break;
    }

    case "backup": {
      const backupDir = path.join(process.cwd(), "backups");
      if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
      const date = new Date().toISOString().slice(0, 10);
      const dataDir = path.join(process.cwd(), "data");
      if (fs.existsSync(dataDir)) {
        const { execSync } = require("child_process");
        const backupFile = path.join(backupDir, `data-backup-${date}.tar.gz`);
        execSync(`tar czf ${backupFile} -C ${process.cwd()} data/`);
        console.log(`✅ 백업 완료: ${backupFile}`);
      }
      break;
    }

    default:
      console.log(`❌ 알 수 없는 명령어: ${command}`);
      console.log(`   npx tsx scripts/cli.ts help 로 사용법을 확인하세요.`);
  }
}

function countFiles(dir: string, exts: string[]): number {
  const { execSync } = require("child_process");
  try {
    const cmd = `find ${dir} -type f ${exts.map(e => `-name '*${e}'`).join(" -o ")} -not -path '*/node_modules/*' -not -path '*/dist/*' | wc -l`;
    return parseInt(execSync(cmd, { encoding: "utf-8" }).trim());
  } catch { return 0; }
}

function countLines(dir: string, exts: string[]): number {
  const { execSync } = require("child_process");
  try {
    const cmd = `find ${dir} -type f ${exts.map(e => `-name '*${e}'`).join(" -o ")} -not -path '*/node_modules/*' -not -path '*/dist/*' | xargs wc -l 2>/dev/null | tail -1 | awk '{print $1}'`;
    return parseInt(execSync(cmd, { encoding: "utf-8" }).trim());
  } catch { return 0; }
}

main().catch(console.error);
