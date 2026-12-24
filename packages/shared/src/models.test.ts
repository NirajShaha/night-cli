import { describe, expect, test } from "bun:test";
import {
  DEFAULT_CHAT_MODEL_ID,
  SUPPORTED_CHAT_MODELS,
  findSupportedChatModel,
} from "./models";

// First smoke test (Session 1). Real route/credits tests come in Session 2.
describe("supported chat models", () => {
  test("the default model exists in the supported list", () => {
    expect(findSupportedChatModel(DEFAULT_CHAT_MODEL_ID)).toBeDefined();
  });

  test("model ids are unique", () => {
    const ids = SUPPORTED_CHAT_MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every model has positive pricing (needed for credits math)", () => {
    for (const model of SUPPORTED_CHAT_MODELS) {
      expect(model.pricing.inputUsdPerMillionTokens).toBeGreaterThan(0);
      expect(model.pricing.outputUsdPerMillionTokens).toBeGreaterThan(0);
    }
  });

  test("free-tier demo models are available", () => {
    const providers = new Set(SUPPORTED_CHAT_MODELS.map((model) => model.provider));
    expect(providers.has("google")).toBe(true);
    expect(providers.has("groq")).toBe(true);
  });
});
