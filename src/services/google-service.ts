// src/services/google-service.ts
let google: any;
try { google = require("googleapis").google; } catch { google = null; }
import { config } from "../utils/config";
import { logger } from "../utils/logger";

const MOD = "Google";

// ── OAuth2 클라이언트 ──
function getAuth() {
  const auth = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret
  );
  auth.setCredentials({ refresh_token: config.google.refreshToken });
  return auth;
}

// ════════════════════════════════════════
// Google Drive
// ════════════════════════════════════════

export async function driveSearch(query: string, limit = 10): Promise<any[]> {
  logger.debug(MOD, `Drive 검색: "${query}"`);

  const drive = google.drive({ version: "v3", auth: getAuth() });

  const res = await drive.files.list({
    q: `fullText contains '${query.replace(/'/g, "\\'")}'`,
    pageSize: limit,
    fields: "files(id, name, mimeType, modifiedTime, webViewLink, size)",
    orderBy: "modifiedTime desc",
  });

  return (res.data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    type: mimeTypeToKorean(f.mimeType || ""),
    modified: f.modifiedTime,
    url: f.webViewLink,
    size: f.size ? formatBytes(Number(f.size)) : "N/A",
  }));
}

export async function driveReadDoc(fileId: string): Promise<string> {
  logger.debug(MOD, `Drive 문서 읽기: ${fileId}`);

  const drive = google.drive({ version: "v3", auth: getAuth() });

  // Google Docs → plain text export
  const res = await drive.files.export({
    fileId,
    mimeType: "text/plain",
  });

  return (res.data as string).slice(0, 8000); // 8K 자 제한
}

// ════════════════════════════════════════
// Gmail
// ════════════════════════════════════════

export async function gmailSearch(query: string, limit = 10): Promise<any[]> {
  logger.debug(MOD, `Gmail 검색: "${query}"`);

  const gmail = google.gmail({ version: "v1", auth: getAuth() });

  const list = await gmail.users.messages.list({
    userId: "me",
    q: query,
    maxResults: limit,
  });

  if (!list.data.messages) return [];

  const messages = await Promise.all(
    list.data.messages.slice(0, limit).map(async (m) => {
      const msg = await gmail.users.messages.get({
        userId: "me",
        id: m.id!,
        format: "metadata",
        metadataHeaders: ["Subject", "From", "Date"],
      });

      const headers = msg.data.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name === name)?.value || "";

      return {
        id: m.id,
        subject: getHeader("Subject"),
        from: getHeader("From"),
        date: getHeader("Date"),
        snippet: msg.data.snippet,
      };
    })
  );

  return messages;
}

export async function gmailReadMessage(messageId: string): Promise<string> {
  logger.debug(MOD, `Gmail 메시지 읽기: ${messageId}`);

  const gmail = google.gmail({ version: "v1", auth: getAuth() });

  const msg = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full",
  });

  const parts = msg.data.payload?.parts || [msg.data.payload];
  let body = "";

  for (const part of parts) {
    if (part?.mimeType === "text/plain" && part.body?.data) {
      body += Buffer.from(part.body.data, "base64").toString("utf-8");
    }
  }

  return body.slice(0, 8000) || msg.data.snippet || "(내용 없음)";
}

// ════════════════════════════════════════
// Google Calendar
// ════════════════════════════════════════

export async function calendarListEvents(
  timeMin?: string,
  timeMax?: string,
  limit = 20
): Promise<any[]> {
  logger.debug(MOD, `Calendar 일정 조회: ${timeMin} ~ ${timeMax}`);

  const calendar = google.calendar({ version: "v3", auth: getAuth() });

  const now = new Date();
  const res = await calendar.events.list({
    calendarId: "primary",
    timeMin: timeMin || now.toISOString(),
    timeMax:
      timeMax ||
      new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    maxResults: limit,
    singleEvents: true,
    orderBy: "startTime",
  });

  return (res.data.items || []).map((e) => ({
    id: e.id,
    title: e.summary,
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    location: e.location || "",
    description: e.description?.slice(0, 200) || "",
    attendees: e.attendees?.map((a) => a.email) || [],
  }));
}

export async function calendarSearch(query: string, limit = 10): Promise<any[]> {
  logger.debug(MOD, `Calendar 검색: "${query}"`);

  const calendar = google.calendar({ version: "v3", auth: getAuth() });

  const res = await calendar.events.list({
    calendarId: "primary",
    q: query,
    maxResults: limit,
    singleEvents: true,
    orderBy: "startTime",
    timeMin: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), // 과거 3개월
    timeMax: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), // 미래 3개월
  });

  return (res.data.items || []).map((e) => ({
    id: e.id,
    title: e.summary,
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    location: e.location || "",
  }));
}

// ── 헬퍼 ──
function mimeTypeToKorean(mime: string): string {
  const map: Record<string, string> = {
    "application/vnd.google-apps.document": "Google 문서",
    "application/vnd.google-apps.spreadsheet": "Google 스프레드시트",
    "application/vnd.google-apps.presentation": "Google 프레젠테이션",
    "application/pdf": "PDF",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPT",
    "application/hwp": "한글(HWP)",
  };
  return map[mime] || mime.split("/").pop() || "파일";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + "B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + "KB";
  return (bytes / (1024 * 1024)).toFixed(1) + "MB";
}
