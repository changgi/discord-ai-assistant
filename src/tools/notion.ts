// src/tools/notion.ts
import * as notionService from "../services/notion-service";

export async function search(query: string, limit?: number) {
  return notionService.searchPages(query, limit || 10);
}

export async function readPage(pageId: string) {
  return notionService.readPage(pageId);
}

export async function queryDB(
  databaseId: string,
  filterProperty?: string,
  filterValue?: string,
  limit?: number
) {
  let filter;
  if (filterProperty && filterValue) {
    filter = {
      property: filterProperty,
      rich_text: { contains: filterValue },
    };
  }
  return notionService.queryDatabase(databaseId, filter, undefined, limit || 20);
}
