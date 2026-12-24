import { describe, expect, test } from "bun:test";
import { parseCorsOrigins, parseEnv } from "./env";

const validEnv = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/nightcli",
  CLERK_SECRET_KEY: "sk_test_123",
  CLERK_PUBLISHABLE_KEY: "pk_test_123",
  POLAR_ACCESS_TOKEN: "polar_oat_123",
  POLAR_PRODUCT_ID: "prod_123",
  POLAR_CREDITS_METER_ID: "meter_123",
};

describe("parseEnv", () => {
  test("accepts a minimal valid env and applies defaults", () => {
    const env = parseEnv(validEnv);
    expect(env.PORT).toBe(3000);
    expect(env.POLAR_SERVER).toBe("sandbox");
    expect(env.CORS_ORIGIN).toBeUndefined();
    expect(env.GEMINI_API_KEY).toBeUndefined();
  });

  test("coerces PORT and accepts explicit values", () => {
    const env = parseEnv({
      ...validEnv,
      PORT: "8080",
      POLAR_SERVER: "production",
      CORS_ORIGIN: "https://a.test,https://b.test",
    });
    expect(env.PORT).toBe(8080);
    expect(env.POLAR_SERVER).toBe("production");
  });

  test("lists every missing required variable in one clear error", () => {
    let error: Error | undefined;
    try {
      parseEnv({});
    } catch (caught) {
      error = caught as Error;
    }

    expect(error).toBeInstanceOf(Error);
    const message = error!.message;
    for (const key of [
      "DATABASE_URL",
      "CLERK_SECRET_KEY",
      "CLERK_PUBLISHABLE_KEY",
      "POLAR_ACCESS_TOKEN",
      "POLAR_PRODUCT_ID",
      "POLAR_CREDITS_METER_ID",
    ]) {
      expect(message).toContain(key);
    }
    expect(message).toContain("is required");
  });

  test("rejects a non-Postgres DATABASE_URL", () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL.*Postgres/,
    );
  });

  test("rejects an invalid PORT", () => {
    expect(() => parseEnv({ ...validEnv, PORT: "abc" })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validEnv, PORT: "70000" })).toThrow(/PORT/);
    expect(() => parseEnv({ ...validEnv, PORT: "0" })).toThrow(/PORT/);
  });

  test("rejects an invalid POLAR_SERVER", () => {
    expect(() => parseEnv({ ...validEnv, POLAR_SERVER: "live" })).toThrow(/POLAR_SERVER/);
  });

  test("accepts optional AI keys", () => {
    const env = parseEnv({
      ...validEnv,
      GEMINI_API_KEY: "AQ.test",
      GROQ_API_KEY: "gsk_test",
      GROQ_GEMINI_KEY: "gsk_legacy",
    });
    expect(env.GEMINI_API_KEY).toBe("AQ.test");
    expect(env.GROQ_API_KEY).toBe("gsk_test");
    expect(env.GROQ_GEMINI_KEY).toBe("gsk_legacy");
  });
});

describe("parseCorsOrigins", () => {
  test("returns an empty list when unset or blank", () => {
    expect(parseCorsOrigins(undefined)).toEqual([]);
    expect(parseCorsOrigins("")).toEqual([]);
    expect(parseCorsOrigins("  ")).toEqual([]);
  });

  test("splits on commas and trims spaces", () => {
    expect(parseCorsOrigins("https://a.test, https://b.test,, https://c.test ")).toEqual([
      "https://a.test",
      "https://b.test",
      "https://c.test",
    ]);
  });
});
