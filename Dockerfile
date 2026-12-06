# ════════════════════════════════════════
# 🏛️ 기록관리교육센터 AI 비서 - Dockerfile
# ════════════════════════════════════════

# ── Stage 1: 빌드 ──
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src/ src/
COPY scripts/ scripts/
RUN npm run build

# ── Stage 2: 실행 ──
FROM node:20-alpine

WORKDIR /app

# 타임존 설정 (한국)
RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/Asia/Seoul /etc/localtime && \
    echo "Asia/Seoul" > /etc/timezone

# PM2 설치
RUN npm install -g pm2

# 프로덕션 의존성만 설치
COPY package*.json ./
RUN npm ci --only=production

# 빌드 결과물 복사
COPY --from=builder /app/dist ./dist
COPY ecosystem.config.js ./
COPY data/ data/ 2>/dev/null || true

# 디렉토리 생성
RUN mkdir -p logs data

# 포트 노출 (대시보드 + 카카오톡)
EXPOSE 3000 5000

# 헬스체크
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/status || exit 1

# PM2로 실행
CMD ["pm2-runtime", "ecosystem.config.js"]
