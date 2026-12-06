// src/services/speech-service.ts
// 🎤 음성 인식 서비스
// 1순위: OpenAI Whisper API (OPENAI_API_KEY 있을 때)
// 2순위: Google Speech-to-Text (GOOGLE_SPEECH_KEY 있을 때)
// 클라이언트: Web Speech API (웹 대시보드/데모에서 사용)

import * as https from "https";
import * as fs from "fs";
import { logger } from "../utils/logger";

const MOD = "Speech";

// ── Whisper API로 음성→텍스트 변환 ──
export async function transcribeWithWhisper(audioBuffer: Buffer, format: string = "webm"): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY 미설정");

  logger.info(MOD, `Whisper 변환 시작 (${(audioBuffer.length / 1024).toFixed(1)}KB, ${format})`);

  return new Promise((resolve, reject) => {
    const boundary = "----FormBoundary" + Date.now().toString(36);

    let body = "";
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="file"; filename="audio.${format}"\r\n`;
    body += `Content-Type: audio/${format}\r\n\r\n`;

    const bodyStart = Buffer.from(body, "utf-8");
    const bodyEnd = Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\nwhisper-1\r\n--${boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\nko\r\n--${boundary}--\r\n`, "utf-8");

    const fullBody = Buffer.concat([bodyStart, audioBuffer, bodyEnd]);

    const options = {
      hostname: "api.openai.com",
      path: "/v1/audio/transcriptions",
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": fullBody.length,
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          if (json.text) {
            logger.info(MOD, `변환 완료: "${json.text.slice(0, 50)}..."`);
            resolve(json.text);
          } else {
            reject(new Error(json.error?.message || "변환 실패"));
          }
        } catch { reject(new Error("응답 파싱 실패")); }
      });
    });
    req.on("error", reject);
    req.write(fullBody);
    req.end();
  });
}

// ── Discord 음성 메시지 처리 ──
export async function processVoiceMessage(audioUrl: string): Promise<string> {
  // 오디오 다운로드
  const audioBuffer = await downloadAudio(audioUrl);

  // Whisper로 변환
  const text = await transcribeWithWhisper(audioBuffer, "ogg");
  return text;
}

// ── 오디오 다운로드 ──
function downloadAudio(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    }).on("error", reject);
  });
}

// ── TTS (텍스트→음성) - OpenAI TTS API ──
export async function textToSpeech(text: string): Promise<Buffer> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY 미설정");

  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: "tts-1",
      input: text.slice(0, 4096),
      voice: "nova",
      response_format: "opus",
    });

    const options = {
      hostname: "api.openai.com",
      path: "/v1/audio/speech",
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

export function isWhisperAvailable(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

// ── 전체 음성 파이프라인: STT → Claude → TTS ──
export async function voicePipeline(
  audioUrl: string,
  channelId: string
): Promise<{ text: string; response: string; audioBuffer?: Buffer }> {
  // 1. STT: 음성 → 텍스트
  logger.info(MOD, "🎤 음성 파이프라인 시작");
  const userText = await processVoiceMessage(audioUrl);
  logger.info(MOD, `STT 완료: "${userText.slice(0, 50)}..."`);

  // 2. AI 처리: 텍스트 → 응답
  const { processMessage } = await import("../ai-engine");
  const response = await processMessage(channelId, userText);
  logger.info(MOD, `AI 응답: ${response.length}자`);

  // 3. TTS: 응답 → 음성 (선택적)
  let audioBuffer: Buffer | undefined;
  try {
    // 긴 응답은 앞부분만 TTS
    const ttsText = response.length > 500 ? response.slice(0, 500) + "... 이하 생략합니다." : response;
    audioBuffer = await textToSpeech(ttsText);
    logger.info(MOD, `TTS 완료: ${(audioBuffer.length / 1024).toFixed(1)}KB`);
  } catch (err: any) {
    logger.warn(MOD, `TTS 실패 (텍스트로 응답): ${err.message}`);
  }

  return { text: userText, response, audioBuffer };
}
