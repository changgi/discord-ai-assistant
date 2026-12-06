// scripts/build-chroma-db.ts
// 🔍 ChromaDB 벡터 DB 구축 스크립트
// Notion, Google Drive, 법령 데이터를 통합 인덱싱
//
// 사용법: npx tsx scripts/build-chroma-db.ts [--source notion|drive|law|all]

import dotenv from "dotenv";
dotenv.config();

import * as fs from "fs";
import * as path from "path";
import * as chromaService from "../src/services/chroma-service";
import { getAvailableServices } from "../src/utils/config";

async function main() {
  console.log(`
╔══════════════════════════════════════════════════════╗
║  🔍 ChromaDB 통합 벡터 DB 구축                       ║
║  Notion + Google Drive + 법령 데이터 인덱싱            ║
╚══════════════════════════════════════════════════════╝
`);

  const source = process.argv[2]?.replace("--source=", "") || "all";
  const services = getAvailableServices();

  let totalDocs = 0;

  // ── 1. 법령 데이터 인덱싱 ──
  if (source === "all" || source === "law") {
    console.log("📚 법령 데이터 인덱싱...");
    const lawDbPath = path.join(process.cwd(), "data", "law-vectors.json");

    if (fs.existsSync(lawDbPath)) {
      const lawDb = JSON.parse(fs.readFileSync(lawDbPath, "utf-8"));
      for (const chunk of lawDb.chunks) {
        chromaService.upsertDocument({
          id: `law-${chunk.id}`,
          source: chunk.source === "지침" ? "guideline" : "law",
          title: `[${chunk.source}] ${chunk.article} ${chunk.title}`,
          content: chunk.content,
          metadata: { tags: chunk.keywords },
        });
        totalDocs++;
      }
      console.log(`  ✅ 법령 ${lawDb.chunks.length}건 인덱싱`);
    } else {
      console.log("  ⚠️  law-vectors.json 없음. 먼저 npm run build-law-db 실행");
    }
  }

  // ── 2. Notion 데이터 인덱싱 ──
  if ((source === "all" || source === "notion") && services.notion) {
    console.log("📝 Notion 문서 인덱싱...");
    try {
      const { Client } = await import("@notionhq/client");
      const notion = new Client({ auth: process.env.NOTION_API_KEY });

      // 최근 변경된 문서 100건 검색
      const response = await notion.search({
        sort: { direction: "descending", timestamp: "last_edited_time" },
        page_size: 100,
      });

      for (const page of response.results) {
        if (page.object !== "page") continue;
        const p = page as any;

        // 제목 추출
        let title = "(제목 없음)";
        if (p.properties) {
          for (const prop of Object.values(p.properties) as any[]) {
            if (prop.type === "title" && prop.title?.length > 0) {
              title = prop.title.map((t: any) => t.plain_text).join("");
              break;
            }
          }
        }

        // 본문 추출 (첫 50블록)
        let content = "";
        try {
          const blocks = await notion.blocks.children.list({
            block_id: p.id,
            page_size: 50,
          });
          content = blocks.results
            .map((b: any) => {
              const data = b[b.type];
              if (data?.rich_text) {
                return data.rich_text.map((t: any) => t.plain_text).join("");
              }
              return "";
            })
            .filter(Boolean)
            .join("\n");
        } catch {}

        if (content.length > 50) {
          chromaService.upsertDocument({
            id: `notion-${p.id}`,
            source: "notion",
            title,
            content: content.slice(0, 5000),
            metadata: {
              url: p.url,
              lastModified: p.last_edited_time,
            },
          });
          totalDocs++;
        }
      }
      console.log(`  ✅ Notion ${response.results.length}건 처리`);
    } catch (e: any) {
      console.log(`  ❌ Notion 인덱싱 실패: ${e.message}`);
    }
  }

  // ── 3. Google Drive 데이터 인덱싱 ──
  if ((source === "all" || source === "drive") && services.googleDrive) {
    console.log("📁 Google Drive 문서 인덱싱...");
    try {
      const { google } = await import("googleapis");
      const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
      );
      auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });

      const drive = google.drive({ version: "v3", auth });

      // Google Docs만 검색 (텍스트 추출 가능)
      const res = await drive.files.list({
        q: "mimeType='application/vnd.google-apps.document'",
        pageSize: 50,
        fields: "files(id, name, modifiedTime, webViewLink)",
        orderBy: "modifiedTime desc",
      });

      for (const file of res.data.files || []) {
        try {
          const exported = await drive.files.export({
            fileId: file.id!,
            mimeType: "text/plain",
          });
          const content = (exported.data as string).slice(0, 5000);

          if (content.length > 50) {
            chromaService.upsertDocument({
              id: `drive-${file.id}`,
              source: "drive",
              title: file.name || "(제목 없음)",
              content,
              metadata: {
                url: file.webViewLink || undefined,
                lastModified: file.modifiedTime || undefined,
                fileType: "Google Docs",
              },
            });
            totalDocs++;
          }
        } catch {}
      }
      console.log(`  ✅ Drive ${res.data.files?.length || 0}건 처리`);
    } catch (e: any) {
      console.log(`  ❌ Drive 인덱싱 실패: ${e.message}`);
    }
  }

  // ── 4. 전체 재인덱싱 ──
  console.log("");
  console.log("🔧 전체 재인덱싱...");
  chromaService.rebuildIndex();

  const stats = chromaService.getStats();
  console.log(`
══════════════════════════════════════════════════
✅ ChromaDB 구축 완료!
   총 문서: ${stats.totalDocuments}건
   - Notion: ${stats.notionDocs}건
   - Drive: ${stats.driveDocs}건
   - 법령: ${stats.lawDocs}건
   어휘 크기: ${stats.vocabularySize}개
══════════════════════════════════════════════════
  `);
}

main().catch(console.error);
