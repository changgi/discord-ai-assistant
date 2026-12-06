// tests/features.test.ts
import { describe, it, expect, beforeAll } from "vitest";

process.env.DISCORD_TOKEN = "test";
process.env.ANTHROPIC_API_KEY = "test";

describe("법령 퀴즈 시스템", () => {
  let quiz: any;
  beforeAll(async () => { quiz = await import("../src/services/quiz-service"); });

  it("기본 퀴즈 5문제 생성", () => {
    const questions = quiz.generateQuiz({ count: 5 });
    expect(questions.length).toBe(5);
    for (const q of questions) {
      expect(q).toHaveProperty("id");
      expect(q).toHaveProperty("question");
      expect(q).toHaveProperty("answer");
      expect(q).toHaveProperty("explanation");
      expect(q).toHaveProperty("article");
      expect(["multiple_choice", "ox"]).toContain(q.type);
    }
  });

  it("카테고리 지정 퀴즈", () => {
    const questions = quiz.generateQuiz({ count: 3, category: "이관" });
    expect(questions.length).toBeGreaterThan(0);
  });

  it("OX 전용 퀴즈", () => {
    const questions = quiz.generateQuiz({ count: 3, type: "ox" });
    for (const q of questions) {
      expect(q.type).toBe("ox");
      expect(typeof q.answer).toBe("boolean");
    }
  });

  it("객관식 퀴즈 선지 4개", () => {
    const questions = quiz.generateQuiz({ count: 3, type: "multiple_choice" });
    for (const q of questions) {
      expect(q.type).toBe("multiple_choice");
      expect(q.choices?.length).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(4);
    }
  });

  it("퀴즈 텍스트 포맷팅", () => {
    const questions = quiz.generateQuiz({ count: 3 });
    const formatted = quiz.formatQuiz(questions);
    expect(formatted).toContain("퀴즈");
    expect(formatted).toContain("정답");
    expect(formatted).toContain("해설");
  });
});

describe("슬래시 커맨드 등록", () => {
  it("14개 커맨드가 정의되어 있다", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("src/slash-commands.ts", "utf-8");
    const count = (content.match(/\{ name:/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(14);
  });
});

describe("음성 서비스", () => {
  it("isWhisperAvailable 반환", async () => {
    const speech = await import("../src/services/speech-service");
    expect(typeof speech.isWhisperAvailable()).toBe("boolean");
  });

  it("voicePipeline 함수 존재", async () => {
    const speech = await import("../src/services/speech-service");
    expect(typeof speech.voicePipeline).toBe("function");
  });
});
