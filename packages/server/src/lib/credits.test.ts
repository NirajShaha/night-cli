import { describe, expect, test } from "bun:test";
import type { LanguageModelUsage } from "ai";
import { calculateCreditsForUsage } from "./credits";

// Only inputTokens/outputTokens matter for credits; the rest of the
// LanguageModelUsage type is optional in practice.
function usage(inputTokens: number, outputTokens: number): LanguageModelUsage {
  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens } as LanguageModelUsage;
}

describe("calculateCreditsForUsage", () => {
  test("gpt-5-nano: 1M input tokens = $0.05 → 5 credits", () => {
    const result = calculateCreditsForUsage({
      provider: "openai",
      model: "gpt-5-nano",
      usage: usage(1_000_000, 0),
    });
    expect(result).toEqual({ credits: 5 });
  });

  test("gpt-5-nano: 1M output tokens = $0.40 → 40 credits", () => {
    const result = calculateCreditsForUsage({
      provider: "openai",
      model: "gpt-5-nano",
      usage: usage(0, 1_000_000),
    });
    expect(result).toEqual({ credits: 40 });
  });

  test("rounds partial credits up (300k input on gpt-5-nano = $0.015 → 2 credits)", () => {
    const result = calculateCreditsForUsage({
      provider: "openai",
      model: "gpt-5-nano",
      usage: usage(300_000, 0),
    });
    expect(result).toEqual({ credits: 2 });
  });

  test("any non-zero cost is billed at least 1 credit", () => {
    const result = calculateCreditsForUsage({
      provider: "openai",
      model: "gpt-5-nano",
      usage: usage(100, 50),
    });
    expect(result).toEqual({ credits: 1 });
  });

  test("zero tokens cost 0 credits", () => {
    const result = calculateCreditsForUsage({
      provider: "openai",
      model: "gpt-5-nano",
      usage: usage(0, 0),
    });
    expect(result).toEqual({ credits: 0 });
  });

  test("exact charges are not bumped by floating-point noise", () => {
    // 100k input ($0.03) + 100k output ($0.25) = $0.28 → 28 credits, not 29.
    const result = calculateCreditsForUsage({
      provider: "google",
      model: "gemini-3.5-flash-lite",
      usage: usage(100_000, 100_000),
    });
    expect(result).toEqual({ credits: 28 });
  });

  test("Gemini 3.5 Flash-Lite pricing (new google provider)", () => {
    // $0.30 input + $2.50 output per 1M tokens = $2.80 → 280 credits
    const result = calculateCreditsForUsage({
      provider: "google",
      model: "gemini-3.5-flash-lite",
      usage: usage(1_000_000, 1_000_000),
    });
    expect(result).toEqual({ credits: 280 });
  });

  test("Groq gpt-oss-120b pricing (new groq provider)", () => {
    // $0.15 input + $0.60 output per 1M tokens = $0.75 → 75 credits
    const result = calculateCreditsForUsage({
      provider: "groq",
      model: "openai/gpt-oss-120b",
      usage: usage(1_000_000, 1_000_000),
    });
    expect(result).toEqual({ credits: 75 });
  });

  test("rejects missing token counts", () => {
    expect(() =>
      calculateCreditsForUsage({
        provider: "openai",
        model: "gpt-5-nano",
        usage: { inputTokens: undefined, outputTokens: 5 } as unknown as LanguageModelUsage,
      }),
    ).toThrow("Credit conversion requires input and output token counts");
  });

  test("rejects non-integer, negative and non-finite token counts", () => {
    const badCounts = [
      { inputTokens: 1.5, outputTokens: 2 },
      { inputTokens: -1, outputTokens: 2 },
      { inputTokens: 2, outputTokens: Number.NaN },
      { inputTokens: 2, outputTokens: Number.POSITIVE_INFINITY },
    ];

    for (const bad of badCounts) {
      expect(() =>
        calculateCreditsForUsage({
          provider: "openai",
          model: "gpt-5-nano",
          usage: bad as unknown as LanguageModelUsage,
        }),
      ).toThrow("Credit conversion requires input and output token counts");
    }
  });

  test("rejects an unsupported provider", () => {
    expect(() =>
      calculateCreditsForUsage({
        provider: "mistral",
        model: "whatever",
        usage: usage(10, 10),
      }),
    ).toThrow("Unsupported billing provider: mistral");
  });

  test("rejects a model that belongs to a different provider", () => {
    // gemini-3.5-flash-lite exists, but it is a "google" model, not "openai".
    expect(() =>
      calculateCreditsForUsage({
        provider: "openai",
        model: "gemini-3.5-flash-lite",
        usage: usage(10, 10),
      }),
    ).toThrow("Unsupported billing model: gemini-3.5-flash-lite");
  });
});
