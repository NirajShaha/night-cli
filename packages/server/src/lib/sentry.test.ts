import { beforeEach, describe, expect, test } from "bun:test";
import {
  buildSentryOptions,
  captureException,
  initSentry,
  isSentryEnabled,
  resetSentryForTests,
} from "./sentry";

describe("Sentry options and capture", () => {
  beforeEach(() => resetSentryForTests());

  test("without a DSN Sentry stays disabled and capture is a no-op", () => {
    expect(initSentry({}, {})).toBe(false);
    expect(isSentryEnabled()).toBe(false);
    expect(() =>
      captureException(new Error("provider down"), {
        requestId: "req_1",
        userId: "user_1",
        tags: { area: "chat_stream" },
      }),
    ).not.toThrow();
  });

  test("builds options with release from the Render commit SHA and no PII/tracing", () => {
    const options = buildSentryOptions(
      { SENTRY_DSN: " https://abc@o1.ingest.sentry.io/2 " },
      { RENDER_GIT_COMMIT: "b8028b138f3de1a27e351144a0cba8850768d864", NODE_ENV: "production" },
    );
    expect(options).toEqual({
      dsn: "https://abc@o1.ingest.sentry.io/2",
      release: "b8028b138f3de1a27e351144a0cba8850768d864",
      environment: "production",
      tracesSampleRate: 0,
      sendDefaultPii: false,
    });
  });

  test("SENTRY_RELEASE and SENTRY_ENVIRONMENT work as local overrides", () => {
    const options = buildSentryOptions(
      { SENTRY_DSN: "https://abc@o1.ingest.sentry.io/2", SENTRY_ENVIRONMENT: "staging" },
      { SENTRY_RELEASE: "local-dev", NODE_ENV: "test" },
    );
    expect(options.release).toBe("local-dev");
    expect(options.environment).toBe("staging");
  });

  test("defaults to development environment without NODE_ENV=production", () => {
    const options = buildSentryOptions({}, { NODE_ENV: "test" });
    expect(options.dsn).toBeUndefined();
    expect(options.release).toBeUndefined();
    expect(options.environment).toBe("development");
  });
});
