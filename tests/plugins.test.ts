// tests/plugins.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("플러그인 시스템", () => {
  let pm: any;
  beforeAll(async () => {
    pm = await import("../src/plugins/plugin-manager");
    pm.initPlugins();
  });

  it("3개 예제 플러그인이 로드된다", () => {
    const list = pm.listPlugins();
    expect(list.length).toBeGreaterThanOrEqual(3);
    const ids = list.map((p: any) => p.id);
    expect(ids).toContain("memo-writer");
    expect(ids).toContain("date-calculator");
    expect(ids).toContain("retention-checker");
  });

  it("플러그인 도구가 등록된다", () => {
    const tools = pm.getPluginTools();
    expect(tools.length).toBeGreaterThanOrEqual(5); // 5개 도구
    const names = tools.map((t: any) => t.name);
    expect(names).toContain("plugin_memo-writer_create_memo");
    expect(names).toContain("plugin_date-calculator_calc_transfer_deadline");
    expect(names).toContain("plugin_retention-checker_check_retention");
  });

  it("memo-writer: 메모 생성", async () => {
    const result = await pm.executePluginTool("plugin_memo-writer_create_memo", {
      title: "이관 일정 확인",
      content: "2020년 생산 기록물 이관 기한 확인 필요",
      recipient: "기록물관리부",
      priority: "긴급",
    });
    const parsed = JSON.parse(result);
    expect(parsed.memo).toContain("이관 일정 확인");
    expect(parsed.priority).toBe("긴급");
  });

  it("date-calculator: 이관 기한 계산", async () => {
    const result = await pm.executePluginTool("plugin_date-calculator_calc_transfer_deadline", {
      production_year: 2018,
      retention_period: 5,
      type: "이관",
    });
    const parsed = JSON.parse(result);
    expect(parsed.retention_expiry).toBe("2024년");
    expect(parsed.deadline).toContain("2029");
    expect(parsed).toHaveProperty("days_left");
    expect(parsed).toHaveProperty("legal_basis");
  });

  it("date-calculator: 일괄 계산", async () => {
    const result = await pm.executePluginTool("plugin_date-calculator_calc_bulk_deadlines", {
      records: [
        { name: "2018 교육기획", production_year: 2018, retention_period: 5 },
        { name: "2020 인사기록", production_year: 2020, retention_period: 10 },
      ],
    });
    const parsed = JSON.parse(result);
    expect(parsed.total).toBe(2);
    expect(parsed.records.length).toBe(2);
  });

  it("retention-checker: 보존기간 검증", async () => {
    const result = await pm.executePluginTool("plugin_retention-checker_check_retention", {
      task_name: "교육과정 기획",
      current_period: 5,
      record_type: "일반",
    });
    const parsed = JSON.parse(result);
    expect(parsed.verdict).toBeTruthy();
    expect(parsed).toHaveProperty("recommended_period");
    expect(parsed).toHaveProperty("legal_basis");
  });

  it("retention-checker: 보존기간 추천", async () => {
    const result = await pm.executePluginTool("plugin_retention-checker_suggest_retention", {
      task_name: "감사 기록",
    });
    const parsed = JSON.parse(result);
    expect(parsed).toHaveProperty("suggested_period");
    expect(parsed.options.length).toBe(3);
  });

  it("플러그인 리로드", () => {
    const reloaded = pm.reloadPlugin("memo-writer");
    expect(reloaded).toBe(true);
  });

  it("없는 플러그인 도구 → 에러", async () => {
    const result = await pm.executePluginTool("nonexist_tool", {});
    expect(result).toContain("플러그인");
  });
});
