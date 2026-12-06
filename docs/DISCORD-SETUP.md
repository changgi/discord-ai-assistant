# 🤖 Discord 봇 생성 가이드

> 기록이 봇을 Discord 서버에 추가하는 단계별 가이드

---

## 1. Discord Application 생성

1. https://discord.com/developers/applications 접속
2. **"New Application"** 클릭
3. 이름: `기록이` (또는 원하는 이름)
4. **"Create"** 클릭

---

## 2. Bot 설정

1. 왼쪽 메뉴에서 **"Bot"** 클릭
2. **"Reset Token"** → 토큰 복사 → `.env`의 `DISCORD_TOKEN`에 입력
3. ⚠️ **토큰은 절대 공개하지 마세요!**

### 필수 설정
- **PUBLIC BOT**: OFF (내부 서버 전용이므로)
- **MESSAGE CONTENT INTENT**: ✅ ON (메시지 내용 읽기 권한)
- **SERVER MEMBERS INTENT**: ✅ ON
- **PRESENCE INTENT**: 선택사항

---

## 3. 봇을 Discord 서버에 초대

1. 왼쪽 메뉴 **"OAuth2"** → **"URL Generator"**
2. **SCOPES** 체크:
   - ✅ `bot`
   - ✅ `applications.commands`
3. **BOT PERMISSIONS** 체크:
   - ✅ Send Messages
   - ✅ Send Messages in Threads
   - ✅ Embed Links
   - ✅ Read Message History
   - ✅ Use External Emojis
   - ✅ Add Reactions
4. 생성된 URL을 브라우저에 붙여넣기
5. 서버 선택 → **"Authorize"**

---

## 4. 브리핑 채널 ID 가져오기

1. Discord에서 **사용자 설정** → **고급** → **개발자 모드** ON
2. 브리핑을 받을 채널 우클릭 → **"채널 ID 복사"**
3. `.env`의 `BRIEFING_CHANNEL_ID`에 입력

---

## 5. 서버 ID 가져오기

1. Discord 서버 이름 우클릭 → **"서버 ID 복사"**
2. `.env`의 `DISCORD_GUILD_ID`에 입력

---

## 6. 사용 방법

### 봇 멘션
```
@기록이 이번 주 교육 일정 알려줘
@기록이 공공기록물법 제26조 설명해줘
@기록이 주간회의록 찾아줘
```

### 특수 명령어
```
!도움    → 사용 가이드
!상태    → 연동 서비스 현황
!초기화  → 대화 리셋
```

### DM (1:1 대화)
봇에게 DM을 보내면 멘션 없이도 응답합니다.

---

## 🔑 추천 채널 구성

```
📂 기록이-AI비서
  ├── 💬 기록이-대화     ← 일상 질문/답변
  ├── 🌅 아침-브리핑     ← 자동 브리핑 (BRIEFING_CHANNEL_ID)
  ├── 📊 주간-리포트     ← 주간 통계
  └── 📚 법령-질의       ← 법령 전문 질문
```

---

*이 가이드를 따라하면 5분 내에 봇 설정이 완료됩니다!*
