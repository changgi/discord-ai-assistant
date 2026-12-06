#!/usr/bin/env npx tsx
// scripts/update-law-db.ts
// 법제처 Open API를 활용한 법령 DB 자동 갱신
// 사용법: npx tsx scripts/update-law-db.ts
// 환경변수: LAW_API_ID (법제처 Open API 인증 ID, 없으면 시뮬레이션)

import * as fs from "fs";
import * as path from "path";
import * as https from "https";

const LAW_API_BASE = "https://www.law.go.kr/DRF";
const LAW_API_ID = process.env.LAW_API_ID || "";
const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "law-vectors.json");
const BACKUP_DIR = path.join(DATA_DIR, "backups");

// ── 법령 목록 (자동 갱신 대상) ──
const TARGET_LAWS = [
  { id: "공공기록물 관리에 관한 법률", msId: "001783", type: "법률" },
  { id: "공공기록물 관리에 관한 법률 시행령", msId: "001784", type: "시행령" },
  { id: "공공기록물 관리에 관한 법률 시행규칙", msId: "001785", type: "시행규칙" },
];

// ── HTTP 요청 헬퍼 ──
function fetchXML(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      let data = "";
      res.on("data", (chunk) => data += chunk);
      res.on("end", () => resolve(data));
    });
    req.on("error", reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error("Timeout")); });
  });
}

// ── 법령 XML 파싱 ──
function parseLawXML(xml: string): { articles: Array<{ article: string; content: string }> } {
  const articles: Array<{ article: string; content: string }> = [];
  
  // 간단한 XML 파싱 (조문 추출)
  const articleRegex = /<조문단위\s[^>]*>[\s\S]*?<조문번호>(.*?)<\/조문번호>[\s\S]*?<조문내용>([\s\S]*?)<\/조문내용>/g;
  let match;
  while ((match = articleRegex.exec(xml)) !== null) {
    const articleNum = match[1].replace(/<[^>]+>/g, "").trim();
    const content = match[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (articleNum && content) {
      articles.push({ article: articleNum, content });
    }
  }
  
  // 대안 파싱 (조문내용 태그만)
  if (articles.length === 0) {
    const altRegex = /<조문>([\s\S]*?)<\/조문>/g;
    while ((match = altRegex.exec(xml)) !== null) {
      const inner = match[1];
      const numMatch = inner.match(/제(\d+)조/);
      const content = inner.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (numMatch && content) {
        articles.push({ article: `제${numMatch[1]}조`, content: content.slice(0, 500) });
      }
    }
  }
  
  return { articles };
}

// ── 메인 ──
async function main() {
  console.log("🔄 법령 DB 자동 갱신 시작");
  console.log(`  API ID: ${LAW_API_ID ? "✅ 설정됨" : "⚠️ 없음 (시뮬레이션 모드)"}`);
  console.log(`  대상: ${TARGET_LAWS.length}개 법령`);
  console.log("");

  // 1. 백업
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
  if (fs.existsSync(DB_PATH)) {
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const backupPath = path.join(BACKUP_DIR, `law-vectors-${timestamp}.json`);
    fs.copyFileSync(DB_PATH, backupPath);
    console.log(`📦 백업 완료: ${backupPath}`);
  }

  // 2. API 호출 또는 시뮬레이션
  if (!LAW_API_ID) {
    console.log("");
    console.log("ℹ️  LAW_API_ID 환경변수가 없어 시뮬레이션 모드로 실행합니다.");
    console.log("    법제처 Open API 키 발급: https://open.law.go.kr");
    console.log("    설정: export LAW_API_ID=your-api-id");
    console.log("");
    console.log("📋 시뮬레이션: 기존 DB에서 법령 갱신 체크 수행");
    
    // 기존 DB 로드하여 통계 출력
    if (fs.existsSync(DB_PATH)) {
      const db = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
      console.log(`  현재 DB: ${db.chunks?.length || 0}개 조항`);
      console.log(`  빌드 일시: ${db.buildDate || "N/A"}`);
      console.log(`  어휘 수: ${db.vocabulary?.length || 0}개`);
    }
    console.log("");
    console.log("✅ 시뮬레이션 완료. 실제 갱신은 LAW_API_ID 설정 후 재실행하세요.");
    return;
  }

  // 실제 API 호출
  let totalUpdated = 0;
  for (const law of TARGET_LAWS) {
    console.log(`\n📜 ${law.id} (${law.type})`);
    
    try {
      // 법제처 Open API 조문 조회
      const url = `${LAW_API_BASE}/lawService.do?OC=${LAW_API_ID}&target=law&type=XML&MST=${law.msId}`;
      console.log(`  API 호출: ${url.slice(0, 80)}...`);
      
      const xml = await fetchXML(url);
      const { articles } = parseLawXML(xml);
      
      console.log(`  파싱 결과: ${articles.length}개 조항`);
      totalUpdated += articles.length;
      
      // 개정 확인
      const revisionMatch = xml.match(/<시행일자>(.*?)<\/시행일자>/);
      if (revisionMatch) {
        console.log(`  최신 시행일: ${revisionMatch[1]}`);
      }
    } catch (err: any) {
      console.error(`  ❌ 실패: ${err.message}`);
    }
  }

  // 3. 갱신된 데이터로 DB 재구축
  if (totalUpdated > 0) {
    console.log(`\n🔨 법령 DB 재구축 중... (${totalUpdated}개 조항)`);
    // build-full-law-db.ts 호출
    const { execSync } = await import("child_process");
    try {
      execSync("npx tsx scripts/build-full-law-db.ts", { stdio: "inherit", cwd: process.cwd() });
      console.log("✅ 법령 DB 재구축 완료");
    } catch {
      console.error("❌ DB 재구축 실패. 수동 실행: npx tsx scripts/build-full-law-db.ts");
    }
  }

  console.log("\n🏁 법령 DB 갱신 완료");
}

main().catch(console.error);
