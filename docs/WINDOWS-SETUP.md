# 🪟 Windows 상시 서버 구축 가이드

> 기록관리교육센터 AI 비서 "기록이"를 Windows PC에서 24시간 운영하는 방법

---

## 📋 사전 준비

### 하드웨어
- Windows 10/11 PC (8GB RAM 이상 권장)
- 유선 랜 연결 (안정성)

### Windows 기본 설정
1. **절전 모드 비활성화**
   - 설정 → 시스템 → 전원 및 절전
   - 화면 끄기: 30분
   - 절전 모드: 없음 (해당 없음)
   
2. **자동 업데이트 재시작 방지**
   - 설정 → Windows 업데이트 → 고급 옵션
   - 사용 시간: 07:00 ~ 23:00 설정

3. **자동 로그인 설정** (재부팅 후 자동 시작 위해)
   - `Win + R` → `netplwiz` 입력
   - "사용자 이름과 암호를 입력해야 이 컴퓨터를 사용할 수 있음" 체크 해제

---

## 1단계: Node.js 설치

### 방법 A: 공식 설치 (권장)
1. https://nodejs.org 에서 **LTS 버전** 다운로드 (20.x)
2. 설치 시 **"Add to PATH"** 체크 확인
3. 설치 완료 후 PowerShell에서 확인:
```powershell
node --version   # v20.x.x
npm --version    # 10.x.x
```

### 방법 B: winget으로 설치
```powershell
winget install OpenJS.NodeJS.LTS
```

---

## 2단계: PM2 설치

```powershell
# PM2 전역 설치
npm install -g pm2

# Windows 자동 시작 설정 (pm2-windows-startup)
npm install -g pm2-windows-startup
pm2-startup install
```

---

## 3단계: 프로젝트 배포

```powershell
# 프로젝트 디렉토리 생성
mkdir C:\apps
cd C:\apps

# 압축 해제 (tar.gz)
tar xzf 기록관리교육센터_AI비서_v1.1_서버운영.tar.gz
cd archives-ai-secretary

# 의존성 설치
npm install

# 환경변수 설정
copy .env.example .env
notepad .env
# ⚠️ 반드시 설정:
# DISCORD_TOKEN=봇토큰
# ANTHROPIC_API_KEY=Claude API키
# BRIEFING_CHANNEL_ID=브리핑채널ID

# 법령 DB 구축
npx tsx scripts/build-law-db.ts

# TypeScript 빌드
npm run build
```

---

## 4단계: PM2로 24시간 실행

```powershell
# PM2로 시작
pm2 start ecosystem.config.js

# 상태 확인
pm2 status

# 현재 상태 저장 (재부팅 후 자동 복구)
pm2 save
```

---

## 5단계: Windows 서비스 등록 (선택사항)

PM2 대신 Windows 서비스로 등록하면 더 안정적입니다.

```powershell
# node-windows 사용
npm install -g node-windows

# 또는 NSSM(Non-Sucking Service Manager) 사용
# https://nssm.cc/download 에서 다운로드 후:
nssm install 기록이봇 "C:\Program Files\nodejs\node.exe" "C:\apps\archives-ai-secretary\dist\index.js"
nssm set 기록이봇 AppDirectory "C:\apps\archives-ai-secretary"
nssm set 기록이봇 Description "기록관리교육센터 AI 비서"
nssm set 기록이봇 Start SERVICE_AUTO_START
nssm start 기록이봇
```

---

## 🔧 트러블슈팅

### "실행 정책" 오류
```powershell
# PowerShell 관리자 권한으로 실행
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### 포트 충돌
```powershell
# 사용 중인 포트 확인
netstat -ano | findstr :8000
# 프로세스 종료
taskkill /PID <PID> /F
```

### PM2 로그 확인
```powershell
pm2 logs
pm2 logs 기록이-bot --lines 50
```

### 방화벽 허용
```powershell
# Node.js 방화벽 허용 (관리자 PowerShell)
New-NetFirewallRule -DisplayName "Node.js" -Direction Inbound -Program "C:\Program Files\nodejs\node.exe" -Action Allow
```

---

*🏛️ 국가기록원 기록관리교육센터 AI 비서 Windows 서버 가이드 v1.0*
