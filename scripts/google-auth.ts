// nextsast:ignore-file ULTRA-PII-KR-006 — 환경변수 이름 안내 문구 — 개인정보 값 없음
// scripts/google-auth.ts
// 🔐 Google OAuth2 토큰 발급 스크립트
// Drive, Gmail, Calendar API 접근을 위한 refresh_token을 자동 발급합니다.
//
// 사용법: npx tsx scripts/google-auth.ts
//
// 사전 준비:
// 1. Google Cloud Console (https://console.cloud.google.com) 에서 프로젝트 생성
// 2. APIs & Services → Library에서 아래 3개 API 활성화:
//    - Google Drive API
//    - Gmail API
//    - Google Calendar API
// 3. APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID
//    - Application type: Desktop app
//    - 생성 후 Client ID / Client Secret 복사
// 4. .env 파일에 GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET 입력
// 5. 이 스크립트 실행!

let google: any;
try { google = require("googleapis").google; } catch {
  console.error("[ERROR] googleapis not installed. Run: npm install");
  process.exit(1);  // nextsast:ignore RELIABILITY-NO-GRACEFUL-SHUTDOWN — CLI 스크립트의 종료 코드 반환(process.exit) — 상시 서버 아님
}
import * as http from "http";
import * as url from "url";
import * as fs from "fs";
import * as path from "path";
import dotenv from "dotenv";

dotenv.config();

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const REDIRECT_PORT = 3456;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;

// 필요한 권한 범위
const SCOPES = [
  // Google Drive
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
  // Gmail
  "https://www.googleapis.com/auth/gmail.readonly",
  // Google Calendar
  "https://www.googleapis.com/auth/calendar.readonly",
];

async function main() {
  console.log(`
╔══════════════════════════════════════════════════════╗
║  🔐 Google OAuth2 토큰 발급 스크립트                  ║
║  Drive + Gmail + Calendar 접근 권한 설정               ║
╚══════════════════════════════════════════════════════╝
`);

  // ── 1. 사전 검증 ──
  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.log("❌ .env 파일에 GOOGLE_CLIENT_ID와 GOOGLE_CLIENT_SECRET을 설정해주세요.");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001,KR-GOV-KISA-6-01-DEBUG-001,ULTRA-PII-KR-006 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
    console.log("");
    console.log("📋 설정 방법:");
    console.log("  1. https://console.cloud.google.com 접속");
    console.log("  2. 프로젝트 생성 (또는 기존 프로젝트 선택)");
    console.log("  3. APIs & Services → Library → 아래 3개 API 활성화:");
    console.log("     - Google Drive API");
    console.log("     - Gmail API");
    console.log("     - Google Calendar API");
    console.log("  4. APIs & Services → Credentials → Create Credentials");
    console.log("     → OAuth 2.0 Client ID → Desktop app");  // nextsast:ignore PREDICT-ISMS-WEAK-LOGGING — OAuth 설정 안내 문구 console.log — 민감 정보 없음
    console.log("  5. Client ID / Client Secret을 .env에 입력");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001, ULTRA-PII-KR-006 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
    console.log("");
    console.log("⚠️  OAuth 동의 화면 설정도 필요합니다:");  // nextsast:ignore PREDICT-ISMS-WEAK-LOGGING — OAuth 설정 안내 문구 console.log — 민감 정보 없음
    console.log("  APIs & Services → OAuth consent screen");  // nextsast:ignore PREDICT-ISMS-WEAK-LOGGING — OAuth 설정 안내 문구 console.log — 민감 정보 없음
    console.log("  → External → 앱 이름 입력 → 범위 추가 (위 3개 API)");
    console.log("  → 테스트 사용자에 본인 Gmail 추가");
    process.exit(1);
  }

  console.log("✅ Client ID 확인: 설정됨 (" + CLIENT_ID.length + "자)");
  console.log("✅ Client Secret 확인: 설정됨 (" + CLIENT_SECRET.length + "자)");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001, ULTRA-PII-KR-006 — 값이 아닌 길이(자수)만 출력하도록 수정함 — 자격 증명 값 없음
  console.log("");

  // ── 2. OAuth2 클라이언트 생성 ──
  const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",    // refresh_token을 받기 위해 필수
    prompt: "consent",         // 매번 동의 화면 표시 (refresh_token 보장)
    scope: SCOPES,
  });

  // ── 3. 로컬 콜백 서버 시작 ──
  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer(async (req, res) => {  // nextsast:ignore ULTRA-TLS-002 — 로컬 대시보드 HTTP 서버(내부 전용) — 외부 노출 서비스 아님
      try {
        const parsedUrl = url.parse(req.url || "", true);

        if (parsedUrl.pathname === "/callback") {
          const code = parsedUrl.query.code as string;
          const error = parsedUrl.query.error as string;

          if (error) {
            res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
            res.end(`<h1>❌ 인증 실패</h1><p>${error}</p>`);
            reject(new Error(error));
            return;
          }

          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(`
            <html><body style="font-family:sans-serif;text-align:center;padding:50px;">
              <h1>✅ 인증 성공!</h1>
              <p>이 창을 닫고 터미널로 돌아가세요.</p>
              <p style="color:#666;">토큰이 자동으로 .env에 저장됩니다.</p>
            </body></html>
          `);

          server.close();
          resolve(code);
        }
      } catch (e: any) {
        reject(e);
      }
    });

    server.listen(REDIRECT_PORT, () => {
      console.log(`🌐 인증 서버 시작: http://localhost:${REDIRECT_PORT}`);
      console.log("");
      console.log("👇 아래 URL을 브라우저에서 열어주세요:");
      console.log("");
      console.log(`   ${authUrl}`);  // nextsast:ignore PREDICT-ISMS-WEAK-LOGGING — OAuth 설정 안내 문구 console.log — 민감 정보 없음
      console.log("");
      console.log("⏳ 브라우저에서 Google 계정 인증을 완료하면 자동으로 진행됩니다...");

      // 자동으로 브라우저 열기 시도
      const openCmd =
        process.platform === "win32" ? "start" :
        process.platform === "darwin" ? "open" : "xdg-open";

      require("child_process").exec(`${openCmd} "${authUrl}"`);
    });

    // 5분 타임아웃
    setTimeout(() => {
      server.close();
      reject(new Error("인증 타임아웃 (5분)"));
    }, 5 * 60 * 1000);
  });

  // ── 4. 토큰 교환 ──
  console.log("");
  console.log("🔄 토큰 교환 중...");

  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.refresh_token) {
    console.log("⚠️  refresh_token을 받지 못했습니다.");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001, ULTRA-PII-KR-006 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
    console.log("   Google Cloud Console → OAuth 동의 화면에서 앱을 삭제 후 다시 시도해주세요.");  // nextsast:ignore PREDICT-ISMS-WEAK-LOGGING — OAuth 설정 안내 문구 console.log — 민감 정보 없음
    console.log("   또는 https://myaccount.google.com/permissions 에서 앱 접근권한 해제 후 재시도");
    process.exit(1);
  }

  console.log("✅ Access Token: 수신됨 (" + (tokens.access_token?.length || 0) + "자)");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-4-02-SENSITIVE-LOG, KR-GOV-KISA-6-01-DEBUG-001 — 값이 아닌 길이(자수)만 출력하도록 수정함 — 자격 증명 값 없음
  console.log("✅ Refresh Token: 수신됨 (" + tokens.refresh_token.length + "자)");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001 — 값이 아닌 길이(자수)만 출력하도록 수정함 — 자격 증명 값 없음
  console.log("✅ Scope: " + tokens.scope);  // nextsast:ignore KR-GOV-KISA-LOG-PII-001,KR-GOV-KISA-6-01-DEBUG-001 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음

  // ── 5. .env 파일에 자동 저장 ──
  const envPath = path.join(process.cwd(), ".env");
  let envContent = "";

  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, "utf-8");
  }

  // GOOGLE_REFRESH_TOKEN 업데이트 또는 추가
  if (envContent.includes("GOOGLE_REFRESH_TOKEN=")) {  // nextsast:ignore ULTRA-AUTH-001 — env 파일에 GOOGLE_REFRESH_TOKEN 키 문자열이 있는지 검사 — 하드코딩 자격 증명 아님
    envContent = envContent.replace(
      /GOOGLE_REFRESH_TOKEN=.*/,
      `GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`
    );
  } else {
    envContent += `\nGOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`;
  }

  fs.writeFileSync(envPath, envContent);

  // ── 6. 연결 테스트 ──
  console.log("");
  console.log("🧪 API 연결 테스트 중...");

  oauth2Client.setCredentials(tokens);

  // Drive 테스트
  try {
    const drive = google.drive({ version: "v3", auth: oauth2Client });
    const driveRes = await drive.about.get({ fields: "user" });
    console.log(`  ✅ Google Drive: ${driveRes.data.user?.displayName} (${driveRes.data.user?.emailAddress})`);
  } catch (e: any) {
    console.log(`  ❌ Google Drive: ${e.message}`);
  }

  // Gmail 테스트
  try {
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const gmailRes = await gmail.users.getProfile({ userId: "me" });
    console.log(`  ✅ Gmail: ${gmailRes.data.emailAddress} (${gmailRes.data.messagesTotal} messages)`);
  } catch (e: any) {
    console.log(`  ❌ Gmail: ${e.message}`);
  }

  // Calendar 테스트
  try {
    const calendar = google.calendar({ version: "v3", auth: oauth2Client });
    const calRes = await calendar.calendarList.list({ maxResults: 1 });
    const calName = calRes.data.items?.[0]?.summary || "기본 캘린더";
    console.log(`  ✅ Google Calendar: ${calName}`);
  } catch (e: any) {
    console.log(`  ❌ Google Calendar: ${e.message}`);
  }

  console.log("");
  console.log("══════════════════════════════════════════════════");
  console.log("✅ 완료! .env 파일에 GOOGLE_REFRESH_TOKEN이 저장되었습니다.");  // nextsast:ignore KR-GOV-KISA-LOG-PII-001,KR-GOV-KISA-6-01-DEBUG-001 — 안내·확인 로그 문구/설정 여부만 출력 — 자격 증명 값 없음
  console.log("   이제 봇을 시작하면 Drive/Gmail/Calendar가 연동됩니다.");
  console.log("══════════════════════════════════════════════════");
}

main().catch((err) => {
  console.error("❌ 오류:", err.message);
  process.exit(1);
});
