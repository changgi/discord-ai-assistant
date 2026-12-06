# 💬 Slack 봇 설정 가이드

## 1. Slack App 생성
1. https://api.slack.com/apps → Create New App → From Scratch
2. 이름: `기록이`, 워크스페이스 선택

## 2. Socket Mode 활성화
1. Settings → Socket Mode → Enable
2. App-Level Token 생성 (scope: `connections:write`)
3. 토큰을 `.env`의 `SLACK_APP_TOKEN`에 입력

## 3. Bot Token 설정
1. OAuth & Permissions → Bot Token Scopes 추가:
   - `app_mentions:read`, `chat:write`, `im:history`, `im:read`, `im:write`, `commands`
2. Install App → Bot User OAuth Token을 `.env`의 `SLACK_BOT_TOKEN`에 입력

## 4. Event Subscriptions
1. Event Subscriptions → Enable
2. Subscribe to bot events: `app_mention`, `message.im`

## 5. Slash Commands (선택)
- `/법령` → 법령 검색
- `/일정` → 일정 조회
- `/검색` → 문서 검색

## 6. 사용법
```
@기록이 이번 주 교육 일정 알려줘
@기록이 공공기록물법 제26조 설명해줘
/법령 이관 기한
```
