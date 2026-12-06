# 대시보드 명세서

## 1. 개요
웹 기반 관리 대시보드 (7탭 UI + v3 REST API 6개 엔드포인트)

## 2. 대시보드 탭 구성

| 탭 | 기능 | 데이터 소스 |
|----|------|-----------|
| 📊 개요 | 시스템 상태, 오늘 통계, 비용 | token-usage.json |
| 📈 통계 | 일별/주별/월별 사용량 차트 | analytics |
| 📝 로그 | 실시간 SSE 로그 스트림 | logger |
| ⚖️ 법령 | 법령 검색 UI | law-vector-db |
| 💰 비용 | 비용 분석, 모델별 사용량 | cost-optimizer |
| 🔍 분석 | 질문 유형 분포, 에이전트별 통계 | analytics |
| ⚙️ 설정 | 시스템 설정, 캐시 관리 | config |

## 3. REST API (v3)

### 3.1 통합 개요
```
GET /api/v3/overview
Response: {
  system: { uptime, memory, cpu },
  cost: { today, thisMonth, saved },
  alerts: { total, urgent, overdue },
  education: { activeCourses, students },
  quiz: { totalQuestions, categories },
  checklist: { thisMonth: { total, completed } }
}
```

### 3.2 이관 계산
```
GET /api/v3/transfer/calculate?year=2018&period=5년
Response: {
  productionYear: 2018,
  retentionPeriod: "5년",
  transferDeadline: "2025-01-01",
  status: "이관시급",
  daysRemaining: -120,
  transferType: "기관이관"
}
```

### 3.3 체크리스트
```
GET /api/v3/checklist/monthly?month=3
GET /api/v3/checklist/quarterly?quarter=1
GET /api/v3/checklist/annual
Response: { type: "monthly", content: "..." }
```

### 3.4 퀴즈
```
GET /api/v3/quiz/generate?difficulty=중급&category=이관&count=5
Response: { questions: [...] }

POST /api/v3/quiz/grade
Body: { questionId: "Q015", selected: 2 }
Response: { correct: true, explanation: "...", legalBasis: "..." }
```

### 3.5 알림
```
GET /api/v3/alerts?limit=10
Response: { alerts: [...], total: 5 }
```

## 4. SSE 실시간 로그

```typescript
// 서버
app.get("/api/logs/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  const sendLog = (entry: LogEntry) => res.write(`data: ${JSON.stringify(entry)}\n\n`);
  logger.on("log", sendLog);
  req.on("close", () => logger.off("log", sendLog));
});

// 클라이언트
const es = new EventSource("/api/logs/stream");
es.onmessage = (e) => appendLog(JSON.parse(e.data));
```

## 5. 기존 엔드포인트

| 경로 | 설명 |
|------|------|
| `GET /health` | 헬스체크 (uptime, memory, version) |
| `GET /metrics` | Prometheus 메트릭 |
| `GET /api/cost` | 비용 통계 |
| `GET /dashboard` | 대시보드 HTML |

## 6. 구현 파일
- `src/dashboard/server.ts` — Express 서버 + 라우팅
- `src/dashboard/dashboard-v2.ts` — HTML UI 생성
- `src/dashboard/dashboard-v3-api.ts` — v3 REST API
