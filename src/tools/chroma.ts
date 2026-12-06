// src/tools/chroma.ts
import * as chromaService from "../services/chroma-service";

export async function search(query: string, source?: string, limit?: number) {
  return chromaService.search(query, {
    source: (source as any) || "all",
    limit: limit || 5,
  });
}

export async function getStats() {
  return chromaService.getStats();
}
