// ecosystem.config.js
// PM2 프로세스 관리 설정 - Windows/Mac 상시 서버용
const path = require("path");

module.exports = {
  apps: [
    {
      // ── 메인 Discord 봇 ──
      name: "기록이-bot",
      script: path.join("dist", "index.js"),
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        LOG_LEVEL: "info",
      },
      // 로그 관리
      log_file: path.join("logs", "combined.log"),
      out_file: path.join("logs", "out.log"),
      error_file: path.join("logs", "error.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      merge_logs: true,
      max_size: "10M",        // 로그 파일 최대 10MB
      retain: 7,              // 7일치 보관
      // 비정상 종료 시 자동 재시작
      min_uptime: "10s",
      max_restarts: 10,
      restart_delay: 5000,    // 5초 후 재시작
      // 크론 자동 재시작 (매일 새벽 4시)
      cron_restart: "0 4 * * *",
    },
    {
      // ── 매일 아침 자동 브리핑 ──
      name: "기록이-briefing",
      script: path.join("dist", "cron", "morning-briefing.js"),
      cwd: __dirname,
      instances: 1,
      autorestart: false,
      watch: false,
      cron_restart: "0 8 * * 1-5",
      env: {
        NODE_ENV: "production",
      },
      log_file: path.join("logs", "briefing.log"),
      out_file: path.join("logs", "briefing-out.log"),
      error_file: path.join("logs", "briefing-error.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
    {
      // ── 주간 리포트 ──
      name: "기록이-weekly",
      script: path.join("dist", "cron", "weekly-report.js"),
      cwd: __dirname,
      instances: 1,
      autorestart: false,
      watch: false,
      cron_restart: "0 9 * * 1",
      env: {
        NODE_ENV: "production",
      },
      log_file: path.join("logs", "weekly.log"),
      out_file: path.join("logs", "weekly-out.log"),
      error_file: path.join("logs", "weekly-error.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
    {
      // ── ChromaDB 자동 인덱싱 ──
      name: "기록이-indexer",
      script: path.join("dist", "cron", "auto-indexer.js"),
      cwd: __dirname,
      instances: 1,
      autorestart: false,
      watch: false,
      cron_restart: "0 */6 * * *",  // 매 6시간
      env: {
        NODE_ENV: "production",
      },
      log_file: path.join("logs", "indexer.log"),
      out_file: path.join("logs", "indexer-out.log"),
      error_file: path.join("logs", "indexer-error.log"),
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
  ],
};
