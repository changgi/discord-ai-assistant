# 알림 엔진 명세서

## 1. 개요
이관 기한 D-30/D-7/D-day 자동 감지 + Discord/대시보드 알림

## 2. 알림 트리거 (7개 임계값)

| 임계값 | 레벨 | 메시지 | 색상 |
|--------|------|--------|------|
| D-30 | info | "30일 후 이관 기한 도래" | 🔵 |
| D-14 | info | "14일 후 이관 기한" | 🔵 |
| D-7 | warning | "7일 후 이관 기한 ⚠️" | 🟡 |
| D-3 | warning | "3일 후 이관 기한 ⚠️" | 🟡 |
| D-1 | urgent | "내일 이관 기한 🔴" | 🟠 |
| D-day | urgent | "오늘 이관 기한! 🔴" | 🔴 |
| 경과 | overdue | "이관 기한 경과 ❌" | ⚫ |

## 3. 데이터 스키마

### 3.1 모니터링 대상 (monitored-records.json)
```typescript
interface MonitoredRecord {
  id: string;                // UUID
  name: string;              // "2018년 행정 문서철"
  productionYear: number;    // 2018
  retentionPeriod: string;   // "5년"
  department?: string;       // "기록관리과"
  responsible?: string;      // "홍길동"
  addedAt: string;           // ISO date
}
```

### 3.2 알림 이력 (alerts-history.json)
```typescript
interface Alert {
  id: string;
  recordId: string;
  record: MonitoredRecord;
  level: "info"|"warning"|"urgent"|"overdue";
  daysUntilDeadline: number;
  threshold: number;         // 트리거된 임계값
  message: string;
  createdAt: string;
  acknowledged: boolean;
}
```

## 4. 이관 기한 계산 로직

```typescript
function calculateDeadline(productionYear: number, retentionPeriod: string): Date {
  const retentionYears = parseRetention(retentionPeriod);
  // 이관 시기: 생산 다음해 1월 1일 + 보존기간 + 5년(처리과 2년 + 기록관 3년)
  // 실제: 생산연도 + 보존기간 + 2(처리과) + 이관 기한
  return new Date(productionYear + retentionYears + 2, 0, 1);
}
```

## 5. 스케줄러

```typescript
function startAlertScheduler(intervalMs: number = 86400000): void {
  // 매일 1회 (기본 24시간)
  setInterval(() => {
    const records = loadMonitoredRecords();
    for (const record of records) {
      const deadline = calculateDeadline(record.productionYear, record.retentionPeriod);
      const daysLeft = Math.ceil((deadline.getTime() - Date.now()) / 86400000);
      const threshold = findThreshold(daysLeft); // D-30, D-7 등
      if (threshold && !isDuplicate(record.id, threshold)) {
        createAlert(record, threshold, daysLeft);
      }
    }
  }, intervalMs);
}
```

## 6. 중복 방지
- 같은 날 + 같은 기록물 + 같은 임계값 → 1회만 발송
- `alerts-history.json`에서 createdAt + recordId + threshold 조합 확인

## 7. Discord 알림 포맷
```
🔔 이관 기한 알림
━━━━━━━━━━━━━━━
📋 2018년 행정 문서철
📅 이관 기한: 2025-01-01 (D-7)
🏢 부서: 기록관리과
👤 담당: 홍길동
⚠️ 7일 후 이관 기한이 도래합니다
```

## 8. API
- `addMonitoredRecord(record)` — 모니터링 대상 추가
- `removeMonitoredRecord(id)` — 모니터링 해제
- `checkDeadlines()` — 수동 체크 (스케줄러 외 즉시 실행)
- `getAlertHistory(limit)` — 알림 이력 조회
- `acknowledgeAlert(id)` — 알림 확인 처리
- `formatAlertsForDiscord(alerts)` — Discord Embed 포맷

## 9. 구현 파일
- `src/services/alert-engine.ts` — 전체 로직
- `src/services/transfer-calculator.ts` — 이관 기한 계산
- MCP: `alert_check`, `alert_history`
- 슬래시: `/알림`
