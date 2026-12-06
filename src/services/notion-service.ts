// src/services/notion-service.ts
let NotionClient: any;
try { NotionClient = require("@notionhq/client").Client; } catch { NotionClient = null; }
import { config } from "../utils/config";
import { logger } from "../utils/logger";

const MOD = "Notion";

let notion: any = null;

function getClient(): any {
  if (!notion) {
    notion = new NotionClient({ auth: config.notion.apiKey });
  }
  return notion;
}

// ── 페이지 검색 ──
export async function searchPages(query: string, limit = 10): Promise<any[]> {
  logger.debug(MOD, `검색: "${query}"`);

  const client = getClient();
  const response = await client.search({
    query,
    page_size: limit,
    sort: { direction: "descending", timestamp: "last_edited_time" },
  });

  return response.results.map((page: any) => ({
    id: page.id,
    title: extractTitle(page),
    url: page.url,
    lastEdited: page.last_edited_time,
    type: page.object,
  }));
}

// ── 페이지 내용 읽기 ──
export async function readPage(pageId: string): Promise<string> {
  logger.debug(MOD, `페이지 읽기: ${pageId}`);

  const client = getClient();
  const blocks = await client.blocks.children.list({
    block_id: pageId,
    page_size: 100,
  });

  return blocks.results.map((block: any) => blockToText(block)).filter(Boolean).join("\n");
}

// ── 데이터베이스 쿼리 ──
export async function queryDatabase(
  databaseId: string,
  filter?: any,
  sorts?: any[],
  limit = 20
): Promise<any[]> {
  logger.debug(MOD, `DB 쿼리: ${databaseId}`);

  const client = getClient();
  const params: any = {
    database_id: databaseId,
    page_size: limit,
  };
  if (filter) params.filter = filter;
  if (sorts) params.sorts = sorts;

  const response = await client.databases.query(params);

  return response.results.map((page: any) => ({
    id: page.id,
    properties: extractProperties(page.properties),
    url: page.url,
    lastEdited: page.last_edited_time,
  }));
}

// ── 헬퍼 함수 ──
function extractTitle(page: any): string {
  if (page.properties) {
    for (const prop of Object.values(page.properties) as any[]) {
      if (prop.type === "title" && prop.title?.length > 0) {
        return prop.title.map((t: any) => t.plain_text).join("");
      }
    }
  }
  return "(제목 없음)";
}

function extractProperties(properties: any): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, prop] of Object.entries(properties) as [string, any][]) {
    switch (prop.type) {
      case "title":
        result[key] = prop.title?.map((t: any) => t.plain_text).join("") || "";
        break;
      case "rich_text":
        result[key] = prop.rich_text?.map((t: any) => t.plain_text).join("") || "";
        break;
      case "number":
        result[key] = prop.number;
        break;
      case "select":
        result[key] = prop.select?.name || "";
        break;
      case "multi_select":
        result[key] = prop.multi_select?.map((s: any) => s.name) || [];
        break;
      case "date":
        result[key] = prop.date?.start || "";
        break;
      case "checkbox":
        result[key] = prop.checkbox;
        break;
      case "url":
        result[key] = prop.url || "";
        break;
      default:
        result[key] = `[${prop.type}]`;
    }
  }
  return result;
}

function blockToText(block: any): string {
  const type = block.type;
  const data = block[type];
  if (!data) return "";

  switch (type) {
    case "paragraph":
    case "heading_1":
    case "heading_2":
    case "heading_3":
    case "bulleted_list_item":
    case "numbered_list_item":
    case "quote":
    case "callout":
      return richTextToPlain(data.rich_text);
    case "code":
      return `\`\`\`${data.language || ""}\n${richTextToPlain(data.rich_text)}\n\`\`\``;
    case "divider":
      return "---";
    case "to_do":
      return `${data.checked ? "☑" : "☐"} ${richTextToPlain(data.rich_text)}`;
    case "toggle":
      return `▸ ${richTextToPlain(data.rich_text)}`;
    default:
      return "";
  }
}

function richTextToPlain(richText: any[]): string {
  if (!richText) return "";
  return richText.map((t: any) => t.plain_text).join("");
}
