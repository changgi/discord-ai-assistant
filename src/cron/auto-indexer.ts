// src/cron/auto-indexer.ts
// 🔄 자동 문서 인덱싱 (매 6시간)
// Notion, Google Drive 변경분을 감지하여 ChromaDB에 자동 반영

import { config } from "../utils/config";
import { logger } from "../utils/logger";
import { getAvailableServices } from "../utils/config";
import * as chromaService from "../services/chroma-service";
import * as fs from "fs";
import * as path from "path";

const MOD = "Indexer";
const STATE_PATH = path.join(process.cwd(), "data", "indexer-state.json");

interface IndexerState {
  lastRun: string;
  notionLastEdited: string;
  driveLastModified: string;
  totalIndexed: number;
}

function loadState(): IndexerState {
  try {
    if (fs.existsSync(STATE_PATH)) {
      return JSON.parse(fs.readFileSync(STATE_PATH, "utf-8"));
    }
  } catch (e: any) { logger.debug?.("Cron", e?.message || "silent error"); }
  return {
    lastRun: "",
    notionLastEdited: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    driveLastModified: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    totalIndexed: 0,
  };
}

function saveState(state: IndexerState) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

// ── Notion 변경분 수집 ──
async function indexNotionChanges(since: string): Promise<number> {
  let count = 0;
  try {
    const { Client } = await import("@notionhq/client");
    const notion = new Client({ auth: config.notion.apiKey });

    const response = await notion.search({
      sort: { direction: "descending", timestamp: "last_edited_time" },
      page_size: 50,
    });

    for (const page of response.results) {
      if (page.object !== "page") continue;
      const p = page as any;

      // since 이후 변경된 것만
      if (p.last_edited_time <= since) continue;

      let title = "(제목 없음)";
      if (p.properties) {
        for (const prop of Object.values(p.properties) as any[]) {
          if (prop.type === "title" && prop.title?.length > 0) {
            title = prop.title.map((t: any) => t.plain_text).join("");
            break;
          }
        }
      }

      // 본문 추출
      let content = "";
      try {
        const blocks = await notion.blocks.children.list({
          block_id: p.id,
          page_size: 50,
        });
        content = blocks.results
          .map((b: any) => {
            const data = b[b.type];
            return data?.rich_text
              ? data.rich_text.map((t: any) => t.plain_text).join("")
              : "";
          })
          .filter(Boolean)
          .join("\n");
      } catch (e: any) { logger.debug?.("Cron", e?.message || "silent error"); }

      if (content.length > 50) {
        chromaService.upsertDocument({
          id: `notion-${p.id}`,
          source: "notion",
          title,
          content: content.slice(0, 5000),
          metadata: { url: p.url, lastModified: p.last_edited_time },
        });
        count++;
      }
    }
  } catch (e: any) {
    logger.error(MOD, `Notion 인덱싱 실패: ${e.message}`);
  }
  return count;
}

// ── Google Drive 변경분 수집 ──
async function indexDriveChanges(since: string): Promise<number> {
  let count = 0;
  try {
    const { google } = await import("googleapis");
    const auth = new google.auth.OAuth2(
      config.google.clientId,
      config.google.clientSecret
    );
    auth.setCredentials({ refresh_token: config.google.refreshToken });
    const drive = google.drive({ version: "v3", auth });

    // since 이후 변경된 Google Docs
    const res = await drive.files.list({
      q: `mimeType='application/vnd.google-apps.document' and modifiedTime>'${since}'`,
      pageSize: 30,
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
          count++;
        }
      } catch (e: any) { logger.debug?.("Cron", e?.message || "silent error"); }
    }
  } catch (e: any) {
    logger.error(MOD, `Drive 인덱싱 실패: ${e.message}`);
  }
  return count;
}

// ── 메인 실행 ──
export async function runAutoIndexer() {
  logger.info(MOD, "🔄 자동 인덱싱 시작");

  const state = loadState();
  const services = getAvailableServices();
  let totalNew = 0;

  // Notion
  if (services.notion) {
    const n = await indexNotionChanges(state.notionLastEdited);
    totalNew += n;
    logger.info(MOD, `Notion: ${n}건 신규/변경`);
    state.notionLastEdited = new Date().toISOString();
  }

  // Drive
  if (services.googleDrive) {
    const n = await indexDriveChanges(state.driveLastModified);
    totalNew += n;
    logger.info(MOD, `Drive: ${n}건 신규/변경`);
    state.driveLastModified = new Date().toISOString();
  }

  // 변경사항 있으면 재인덱싱
  if (totalNew > 0) {
    chromaService.rebuildIndex();
    logger.info(MOD, `✅ ${totalNew}건 인덱싱 완료`);
  } else {
    logger.info(MOD, "변경사항 없음");
  }

  state.lastRun = new Date().toISOString();
  state.totalIndexed += totalNew;
  saveState(state);
}

// 직접 실행 시
if (require.main === module) {
  const dotenv = require("dotenv");
  dotenv.config();
  runAutoIndexer().then(() => process.exit(0)).catch((e) => {
    logger.error('AutoIdx', 'indexer error', e);
    process.exit(1);
  });
}
