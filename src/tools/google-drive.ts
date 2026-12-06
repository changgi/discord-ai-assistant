// src/tools/google-drive.ts
import * as googleService from "../services/google-service";

export async function search(query: string, limit?: number) {
  return googleService.driveSearch(query, limit || 10);
}

export async function readDoc(fileId: string) {
  return googleService.driveReadDoc(fileId);
}
