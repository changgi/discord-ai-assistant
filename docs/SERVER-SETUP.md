# 🖥️ Mac Mini 상시 서버 구축 가이드

> 기록관리교육센터 AI 비서 "기록이"를 Mac Mini에서 24시간 운영하는 방법

---

## 📋 사전 준비

### 하드웨어
- Mac Mini (M1 이상 권장, M2/M4도 가능)
- 유선 랜 연결 (안정성)
- UPS 무정전전원장치 (선택사항, 정전 대비)

### Mac Mini 기본 설정
```bash
# 1. 잠자기 비활성화 (24시간 운영)
sudo pmset -a sleep 0
sudo pmset -a hibernatemode 0
sudo pmset -a disablesleep 1

# 2. 디스플레이 끄기만 허용
sudo pmset -a displaysleep 10

# 3. 전원 복구 후 자동 부팅 (정전 후)
sudo pmset -a autorestart 1

# 4. 원격 접속 활성화
sudo systemsetup -setremotelogin on

# 5. 방화벽에서 Node.js 허용
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add /usr/local/bin/node
```

---

## 1단계: Node.js 설치

```bash
# Homebrew 설치 (없는 경우)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node.js 18+ (LTS)
brew install node@20

# 버전 확인
node --version   # v20.x.x
npm --version    # 10.x.x
```

---

## 2단계: PM2 설치 (프로세스 매니저)

```bash
# PM2 전역 설치
npm install -g pm2

# PM2가 Mac 부팅 시 자동 시작되도록 설정
pm2 startup

# 위 명령 출력에 나오는 sudo 명령어를 복사해서 실행
# 예: sudo env PATH=$PATH:/usr/local/bin pm2 startup launchd -u 유저명 --hp /Users/유저명
```

---

## 3단계: 프로젝트 배포

```bash
# 프로젝트 디렉토리 생성
mkdir -p ~/apps
cd ~/apps

# 프로젝트 복사 (tar.gz 파일을 Mac Mini로 전송 후)
tar xzf 기록관리교육센터_AI비서_v1.0.tar.gz
cd archives-ai-secretary

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env
nano .env   # 또는 vi .env

# ⚠️ 반드시 설정해야 하는 키:
# DISCORD_TOKEN=봇토큰
# ANTHROPIC_API_KEY=Claude API키
# BRIEFING_CHANNEL_ID=브리핑채널ID
# (나머지 서비스는 선택사항)

# 법령 DB 구축
npx tsx scripts/build-law-db.ts

# TypeScript 빌드
npm run build
```

---

## 4단계: PM2로 24시간 실행

```bash
# PM2로 시작 (ecosystem.config.js 사용)
pm2 start ecosystem.config.js

# 상태 확인
pm2 status

# 예상 출력:
# ┌──────────────────┬────┬──────┬───────┬────────┐
# │ App name         │ id │ mode │ status│ restart│
# ├──────────────────┼────┼──────┼───────┼────────┤
# │ 기록이-bot       │ 0  │ fork │ online│ 0      │
# │ 기록이-briefing  │ 1  │ fork │ online│ 0      │
# │ 기록이-weekly    │ 2  │ fork │ online│ 0      │
# └──────────────────┴────┴──────┴───────┴────────┘

# 현재 상태를 저장 (부팅 후 자동 복구)
pm2 save
```

---

## 5단계: 자동 브리핑 확인

### 스케줄 요약

| 작업 | 시간 | 설명 |
|------|------|------|
| 🌅 아침 브리핑 | 평일 08:00 | 오늘 일정 + 미확인 메일 + 최근 문서 |
| 📊 주간 리포트 | 월요일 09:00 | 지난 주 통계 + 성과 요약 |
| 🔄 봇 자동 재시작 | 매일 04:00 | 메모리 정리 + 안정성 유지 |

### 브리핑 수동 테스트

```bash
# 아침 브리핑 수동 실행
npx tsx src/cron/morning-briefing.ts

# 주간 리포트 수동 실행
npx tsx src/cron/weekly-report.ts
```

---

## 6단계: 모니터링

### 실시간 로그

```bash
# 전체 로그
pm2 logs

# 봇 로그만
pm2 logs 기록이-bot

# 브리핑 로그만
pm2 logs 기록이-briefing
```

### PM2 웹 모니터링 (선택사항)

```bash
# PM2 Plus 무료 연동 (웹 대시보드)
pm2 link [secret] [public]
# https://app.pm2.io 에서 확인
```

### 상태 확인 명령어

```bash
pm2 status          # 프로세스 상태
pm2 monit           # 실시간 CPU/메모리 모니터
pm2 info 기록이-bot  # 상세 정보
```

---

## 7단계: 업데이트 방법

```bash
cd ~/apps/archives-ai-secretary

# 코드 업데이트 후
npm run build

# PM2 재시작
pm2 restart 기록이-bot

# 또는 전체 재시작
pm2 restart all
```

---

## 🔧 트러블슈팅

### 봇이 응답하지 않을 때
```bash
pm2 restart 기록이-bot
pm2 logs 기록이-bot --lines 50   # 최근 50줄 로그 확인
```

### 메모리 사용량이 높을 때
```bash
pm2 restart 기록이-bot   # 재시작으로 메모리 해제
# ecosystem.config.js의 max_memory_restart 값 조정
```

### 브리핑이 안 올 때
```bash
# 수동 테스트
npx tsx src/cron/morning-briefing.ts

# 환경변수 확인
echo $BRIEFING_CHANNEL_ID

# PM2 크론 확인
pm2 describe 기록이-briefing
```

### 정전 후 복구
```bash
# Mac 자동 부팅 → PM2 자동 시작 → 봇 자동 복구
# 확인:
pm2 status
```

---

## 📱 원격 관리 (외부에서 접속)

### SSH 접속
```bash
# 같은 네트워크
ssh 유저명@mac-mini-ip

# 외부에서 (Tailscale 추천)
brew install tailscale
# Mac Mini와 노트북 모두에 Tailscale 설치
# ssh 유저명@mac-mini.tailnet-name
```

### Tailscale 설정 (무료)
1. https://tailscale.com 계정 생성
2. Mac Mini에 Tailscale 설치
3. 외부 기기에서도 Tailscale 설치
4. 같은 계정으로 로그인 → 어디서든 SSH 접속 가능

---

## 📊 디렉토리 구조 (배포 후)

```
~/apps/archives-ai-secretary/
├── dist/                    # 빌드된 JS 파일
├── data/
│   ├── law-vectors.json     # 법령 벡터 DB
│   └── usage-stats.json     # 사용 통계
├── logs/
│   ├── combined.log         # 전체 로그
│   ├── out.log              # 표준 출력
│   ├── error.log            # 에러 로그
│   ├── briefing.log         # 브리핑 로그
│   └── weekly.log           # 주간 리포트 로그
├── .env                     # 환경변수 (비밀!)
├── ecosystem.config.js      # PM2 설정
└── package.json
```

---

*🏛️ 국가기록원 기록관리교육센터 AI 비서 서버 구축 가이드 v1.0*
