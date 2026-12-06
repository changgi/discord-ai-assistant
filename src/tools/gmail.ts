// src/tools/gmail.ts
import * as googleService from "../services/google-service";

export async function search(query: string, limit?: number) {
  return googleService.gmailSearch(query, limit || 10);
}

export async function readMessage(messageId: string) {
  return googleService.gmailReadMessage(messageId);
}
