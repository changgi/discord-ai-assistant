// src/tools/google-calendar.ts
import * as googleService from "../services/google-service";

export async function listEvents(timeMin?: string, timeMax?: string, limit?: number) {
  return googleService.calendarListEvents(timeMin, timeMax, limit || 20);
}

export async function search(query: string, limit?: number) {
  return googleService.calendarSearch(query, limit || 10);
}
