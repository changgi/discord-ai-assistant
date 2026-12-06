# 배포 가이드

## 1. 사전 요구사항

| 항목 | 최소 | 권장 |
|------|------|------|
| Node.js | 18.x | 20.x |
| npm | 9.x | 10.x |
| RAM | 512MB | 2GB |
| 디스크 | 500MB | 2GB |
| OS | Ubuntu 22.04 / macOS | Ubuntu 24.04 |
| Docker | 24.x (선택) | 최신 |

## 2. 방법 A — 원클릭 설치

```bash
git clone https://github.com/your-org/archives-ai-secretary.git
cd archives-ai-secretary
bash setup.sh
```

### setup.sh 6단계
1. Node.js 버전 확인 (18+)
2. `npm ci` 패키지 설치
3. `.env.example` → `.env` 복사 (이미 있으면 스킵)
4. `npx tsx scripts/build-full-law-db.ts` 법령 DB 구축
5. `npx tsx scripts/seed-faq-cache.ts` FAQ 캐시 시드
6. `npx tsc` TypeScript 빌드

## 3. 방법 B — 수동 설치

```bash
# 1. 클론
git clone https://github.com/your-org/archives-ai-secretary.git
cd archives-ai-secretary

# 2. 패키지
npm install

# 3. 환경변수
cp .env.example .env
# .env 편집: API 키 입력

# 4. 법령 DB
npx tsx scripts/build-full-law-db.ts
npx tsx scripts/build-extended-law-db.ts

# 5. FAQ 시드
npx tsx scripts/seed-faq-cache.ts

# 6. 빌드
npx tsc

# 7. 테스트
npm test

# 8. 실행
npm run dev
```

## 4. 방법 C — Docker 배포

```bash
# 프로덕션 (app + nginx + backup)
docker-compose -f docker-compose.prod.yml up -d

# 로그 확인
docker-compose -f docker-compose.prod.yml logs -f app
```

### docker-compose.prod.yml 구조
```yaml
services:
  app:
    build: .
    ports: ["3000:3000", "5000:5000"]
    volumes: ["./data:/app/data"]
    env_file: .env
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports: ["80:80"]
    volumes: ["./nginx/nginx.conf:/etc/nginx/nginx.conf"]
    depends_on: [app]

  backup:
    image: alpine
    volumes: ["./data:/data", "./backups:/backups"]
    command: |
      sh -c 'while true; do
        tar czf /backups/backup-$(date +%Y%m%d).tar.gz /data/
        find /backups -mtime +7 -delete
        sleep 86400
      done'
```

## 5. 환경변수 설정

```env
# === 필수 ===
ANTHROPIC_API_KEY=sk-ant-xxx     # Claude API
DISCORD_TOKEN=xxx                 # Discord 봇

# === 선택 (사용할 서비스만) ===
NOTION_TOKEN=secret_xxx           # Notion
GOOGLE_CLIENT_ID=xxx              # Google OAuth
GOOGLE_CLIENT_SECRET=xxx
YOUTUBE_API_KEY=xxx               # YouTube
LAW_API_KEY=xxx                   # 법제처 OpenAPI

# === 시스템 ===
NODE_ENV=production
DASHBOARD_PORT=3000
KAKAO_PORT=5000
```

## 6. Discord 봇 설정

1. [Discord Developer Portal](https://discord.com/developers) → New Application
2. Bot 탭 → Reset Token → `.env`에 입력
3. OAuth2 → URL Generator → bot + applications.commands 체크
4. 생성된 URL로 서버 초대
5. `npx tsx src/bot.ts` 실행
6. 서버에서 `/법령 질문:이관 기한` 테스트

## 7. MCP (Claude Desktop) 설정

`~/Library/Application Support/Claude/claude_desktop_config.json` (macOS):
```json
{
  "mcpServers": {
    "archives-ai": {
      "command": "npx",
      "args": ["tsx", "/full/path/to/mcp-server/index.ts"]
    }
  }
}
```
Claude Desktop 재시작 후 도구 33개 확인

## 8. 방화벽 포트

| 포트 | 서비스 | 외부 노출 |
|------|--------|----------|
| 80 | nginx (HTTP) | ✅ |
| 443 | nginx (HTTPS) | ✅ (권장) |
| 3000 | 대시보드 | ❌ (nginx 뒤) |
| 5000 | 카카오톡 | ❌ (nginx 뒤) |

## 9. 헬스체크

```bash
# 앱 상태
curl http://localhost:3000/health

# Prometheus 메트릭
curl http://localhost:3000/metrics

# 대시보드
open http://localhost:3000/dashboard
```

## 10. 트러블슈팅

| 증상 | 원인 | 해결 |
|------|------|------|
| `ECONNREFUSED` | Discord 토큰 잘못됨 | `.env` 토큰 확인 |
| `401 Unauthorized` | API 키 만료 | Anthropic 콘솔에서 재발급 |
| `law-db.json not found` | 빌드 스크립트 미실행 | `npx tsx scripts/build-full-law-db.ts` |
| 메모리 부족 | ChromaDB 로드 | `NODE_OPTIONS=--max-old-space-size=2048` |
| 포트 충돌 | 이미 사용 중 | `.env`에서 포트 변경 |
