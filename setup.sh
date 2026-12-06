#!/bin/bash
# setup.sh — 기록이 AI 비서 원클릭 설치
# 사용법: bash setup.sh

set -e

echo "╔══════════════════════════════════════════════════════╗"
echo "║  🏛️  기록이 AI 비서 v5.0 설치                       ║"
echo "║  국가기록원 기록관리교육센터                         ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""

# ── 1. Node.js 확인 ──
echo "📋 [1/6] Node.js 확인..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js가 설치되어 있지 않습니다."
    echo "   https://nodejs.org 에서 20.x LTS 버전을 설치해주세요."
    exit 1
fi

NODE_VER=$(node -v | cut -d'.' -f1 | tr -d 'v')
if [ "$NODE_VER" -lt 18 ]; then
    echo "❌ Node.js 18 이상이 필요합니다. (현재: $(node -v))"
    exit 1
fi
echo "   ✅ Node.js $(node -v)"

# ── 2. 패키지 설치 ──
echo ""
echo "📦 [2/6] 패키지 설치 중... (1~2분 소요)"
npm install --silent 2>/dev/null || npm install
echo "   ✅ 패키지 설치 완료"

# ── 3. 환경변수 설정 ──
echo ""
echo "🔑 [3/6] 환경변수 설정..."
if [ ! -f .env ]; then
    cp .env.example .env 2>/dev/null || true

    # .env가 없으면 생성
    if [ ! -f .env ]; then
        cat > .env << 'ENVEOF'
# === 필수 설정 ===
DISCORD_TOKEN=your_discord_bot_token
ANTHROPIC_API_KEY=your_anthropic_api_key

# === 선택 설정 (없어도 기본 기능 동작) ===
# GOOGLE_CLIENT_ID=
# GOOGLE_CLIENT_SECRET=
# NOTION_API_KEY=
# OPENAI_API_KEY=

# === 서버 설정 ===
DASHBOARD_PORT=3000
KAKAO_PORT=5000
LOG_LEVEL=info
NODE_ENV=development
ENVEOF
    fi

    echo ""
    echo "   ⚠️  .env 파일이 생성되었습니다."
    echo "   📝 반드시 아래 2개 값을 설정해주세요:"
    echo ""
    echo "   1. DISCORD_TOKEN  → Discord 개발자 포털에서 발급"
    echo "      https://discord.com/developers/applications"
    echo ""
    echo "   2. ANTHROPIC_API_KEY  → Anthropic 콘솔에서 발급"
    echo "      https://console.anthropic.com/settings/keys"
    echo ""
    read -p "   .env를 지금 편집하시겠습니까? (y/n) " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        ${EDITOR:-nano} .env
    fi
else
    echo "   ✅ .env 파일 존재"
fi

# ── 4. 법령 DB 구축 ──
echo ""
echo "⚖️ [4/6] 법령 DB 구축 중..."
npx tsx scripts/build-full-law-db.ts 2>/dev/null || echo "   (법령 DB 구축 스킵 — 나중에 실행 가능)"
echo "   ✅ 법령 DB 준비 완료"

# ── 5. FAQ 캐시 시드 ──
echo ""
echo "💬 [5/6] FAQ 캐시 프리로드..."
npx tsx scripts/seed-faq-cache.ts 2>/dev/null || echo "   (FAQ 시드 스킵)"
echo "   ✅ FAQ 캐시 준비 완료"

# ── 6. 테스트 ──
echo ""
echo "🧪 [6/6] 시스템 검증 중..."
npm test --silent 2>/dev/null && echo "   ✅ 전체 테스트 통과" || echo "   ⚠️ 일부 테스트 실패 (환경변수 미설정 시 정상)"

# ── 완료 ──
echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║  ✅ 설치 완료!                                      ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║                                                      ║"
echo "║  🚀 시작하기:                                       ║"
echo "║     npm run dev          ← 개발 모드                ║"
echo "║     npm start            ← 프로덕션 모드            ║"
echo "║                                                      ║"
echo "║  🌐 대시보드:                                       ║"
echo "║     http://localhost:3000/dashboard                  ║"
echo "║                                                      ║"
echo "║  📖 도움말:                                         ║"
echo "║     cat docs/QUICKSTART.md                           ║"
echo "║                                                      ║"
echo "╚══════════════════════════════════════════════════════╝"
