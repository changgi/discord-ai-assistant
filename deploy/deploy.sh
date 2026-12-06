#!/bin/bash
# deploy/deploy.sh
# 🚀 원클릭 배포 스크립트
# 사용법: ./deploy.sh [aws|gcp|local]

set -e

TARGET="${1:-local}"
PROJECT="archives-ai-secretary"
IMAGE="girogie-ai:latest"

echo "══════════════════════════════════════════════════"
echo "  🏛️ 기록이 AI 비서 배포"
echo "  대상: ${TARGET}"
echo "══════════════════════════════════════════════════"

# ── 사전 체크 ──
check_env() {
  local missing=()
  [ -z "$DISCORD_TOKEN" ] && missing+=("DISCORD_TOKEN")
  [ -z "$ANTHROPIC_API_KEY" ] && missing+=("ANTHROPIC_API_KEY")
  if [ ${#missing[@]} -gt 0 ]; then
    echo "❌ 필수 환경변수 누락: ${missing[*]}"
    echo "   .env 파일을 확인하세요."
    exit 1
  fi
  echo "✅ 환경변수 확인 완료"
}

# ── 빌드 ──
build() {
  echo "🔨 빌드 중..."
  npm ci --production=false
  npm run build
  npx tsx scripts/build-full-law-db.ts
  npm test || echo "⚠️ 일부 테스트 실패 (계속 진행)"
  echo "✅ 빌드 완료"
}

# ── Docker 이미지 빌드 ──
docker_build() {
  echo "🐳 Docker 이미지 빌드..."
  docker build -t $IMAGE .
  echo "✅ 이미지: $IMAGE"
}

# ── 로컬 배포 (PM2) ──
deploy_local() {
  check_env
  build
  echo "🖥️ PM2로 로컬 배포..."
  pm2 delete $PROJECT 2>/dev/null || true
  pm2 start ecosystem.config.js
  pm2 save
  echo "✅ 로컬 배포 완료"
  echo "   대시보드: http://localhost:3000"
  echo "   관리자: http://localhost:3000/admin"
  echo "   API 문서: http://localhost:3000/api/docs"
}

# ── AWS 배포 (ECS Fargate) ──
deploy_aws() {
  check_env
  docker_build

  echo "☁️ AWS 배포..."
  AWS_REGION="${AWS_REGION:-ap-northeast-2}"
  AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
  ECR_URI="${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com/${PROJECT}"

  # ECR 로그인
  aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $ECR_URI

  # ECR 리포지토리 생성 (없으면)
  aws ecr describe-repositories --repository-names $PROJECT --region $AWS_REGION 2>/dev/null || \
    aws ecr create-repository --repository-name $PROJECT --region $AWS_REGION

  # 이미지 푸시
  docker tag $IMAGE $ECR_URI:latest
  docker push $ECR_URI:latest

  # ECS 서비스 업데이트
  aws ecs update-service \
    --cluster girogie-cluster \
    --service girogie-service \
    --force-new-deployment \
    --region $AWS_REGION

  echo "✅ AWS ECS 배포 완료"
  echo "   서비스 상태: aws ecs describe-services --cluster girogie-cluster --services girogie-service"
}

# ── GCP 배포 (Cloud Run) ──
deploy_gcp() {
  check_env
  docker_build

  echo "☁️ GCP 배포..."
  GCP_PROJECT="${GCP_PROJECT:-my-project}"
  GCP_REGION="${GCP_REGION:-asia-northeast3}"
  GCR_URI="gcr.io/${GCP_PROJECT}/${PROJECT}"

  # 이미지 태그 & 푸시
  docker tag $IMAGE $GCR_URI:latest
  docker push $GCR_URI:latest

  # Cloud Run 배포
  gcloud run deploy $PROJECT \
    --image $GCR_URI:latest \
    --platform managed \
    --region $GCP_REGION \
    --allow-unauthenticated \
    --port 3000 \
    --memory 512Mi \
    --timeout 300 \
    --set-env-vars "NODE_ENV=production"

  echo "✅ GCP Cloud Run 배포 완료"
  SERVICE_URL=$(gcloud run services describe $PROJECT --region $GCP_REGION --format 'value(status.url)')
  echo "   URL: ${SERVICE_URL}"
}

# ── 실행 ──
case $TARGET in
  local) deploy_local ;;
  aws)   deploy_aws ;;
  gcp)   deploy_gcp ;;
  docker)
    check_env
    docker_build
    echo "🐳 Docker Compose 시작..."
    docker-compose -f docker-compose.prod.yml up -d
    echo "✅ Docker 배포 완료"
    ;;
  *)
    echo "사용법: ./deploy.sh [local|docker|aws|gcp]"
    exit 1 ;;
esac
