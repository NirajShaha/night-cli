import { beforeEach, describe, expect, mock, test } from "bun:test";
import * as actualAi from "ai";
import {
  LIMITS,
  resetRateLimits,
  resetWindowRateLimits,
} from "./middleware/rate-limit";

// Env is validated when the app loads; give tests a complete, fake environment.
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/nightcli_test";
process.env.CLERK_SECRET_KEY = "sk_test_dummy";
process.env.CLERK_PUBLISHABLE_KEY = "pk_test_dummy";
process.env.POLAR_ACCESS_TOKEN = "polar_oat_dummy";
process.env.POLAR_PRODUCT_ID = "prod_dummy";
process.env.POLAR_CREDITS_METER_ID = "meter_dummy";
process.env.POLAR_SERVER = "sandbox";
process.env.PORT = "3000";
process.env.CORS_ORIGIN = "https://dashboard.test, https://preview.test";

// Provider keys: the public demo has Gemini + Groq only.
process.env.GEMINI_API_KEY = "test-gemini-key";
process.env.GROQ_GEMINI_KEY = "test-groq-key";
delete process.env.OPENAI_API_KEY;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.GROQ_API_KEY;

// ---------------------------------------------------------------------------
// Fakes. They must be registered BEFORE importing the app, because routes
// import these modules at load time.
// ---------------------------------------------------------------------------

type FakeSession = {
  id: string;
  userId: string;
  title: string;
  messages: unknown;
  createdAt: Date;
  updatedAt: Date;
};

let sessions: FakeSession[] = [];
let idCounter = 0;
const dbState = { failQuery: false };

const fakeDb = {
  $queryRaw: async () => {
    if (dbState.failQuery) throw new Error("database is down");
    return [{ "?column?": 1 }];
  },
  session: {
    findMany: async (args: any) => {
      const skip = args?.skip ?? 0;
      const take = args?.take ?? Number.MAX_SAFE_INTEGER;
      const rows = sessions
        .filter((session) => session.userId === args?.where?.userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(skip, skip + take);

      const select = args?.select as Record<string, boolean> | undefined;
      if (!select) return rows;

      return rows.map((row) => {
        const output: Record<string, unknown> = {};
        for (const [key, enabled] of Object.entries(select)) {
          if (enabled) output[key] = (row as Record<string, unknown>)[key];
        }
        return output;
      });
    },
    findUnique: async (args: any) => {
      const where = args?.where ?? {};
      return sessions.find((s) => s.id === where.id && s.userId === where.userId) ?? null;
    },
    create: async (args: any) => {
      idCounter += 1;
      const createdAt = new Date(Date.UTC(2026, 11, 24, 10, 0, idCounter));
      const row: FakeSession = {
        id: `session_${idCounter}`,
        userId: args.data.userId,
        title: args.data.title,
        messages: [],
        createdAt,
        updatedAt: createdAt,
      };
      sessions.push(row);
      return row;
    },
    update: async (args: any) => {
      const index = sessions.findIndex(
        (s) => s.id === args?.where?.id && s.userId === args?.where?.userId,
      );
      const existing = sessions[index];
      if (!existing) throw new Error("Session not found");
      const updated: FakeSession = {
        ...existing,
        messages: args.data.messages,
        updatedAt: new Date(),
      };
      sessions[index] = updated;
      return updated;
    },
  },
};

const polarState = {
  balance: 0,
  failBalanceCheck: false,
  checkoutUrl: "https://polar.test/checkout/abc",
  portalUrl: "https://polar.test/portal/abc",
  checkoutCalls: [] as Array<{ customerExternalId: string; requestUrl: string }>,
  portalCalls: [] as Array<{ customerExternalId: string; requestUrl: string }>,
  ingestCalls: [] as Array<{
    externalCustomerId: string;
    eventId: string;
    credits: number;
  }>,
};

// Fake streaming result: `toUIMessageStreamResponse` runs the route's
// onFinish callback (what the real AI SDK does after the stream ends) so the
// test covers persistence + usage ingestion end-to-end.
const chatState = {
  responseId: "assistant_reply_1",
  replyText: "The middleware now verifies session tokens.",
  usage: {
    inputTokens: 100_000,
    outputTokens: 100_000,
    totalTokens: 200_000,
  } as Record<string, unknown>,
  failUsage: false,
};

mock.module("@nightcli/database/client", () => ({ db: fakeDb }));

mock.module("./lib/polar", () => ({
  getAvailableCreditsBalance: async (_customerExternalId: string) => {
    if (polarState.failBalanceCheck) throw new Error("Polar is down");
    return polarState.balance;
  },
  createCheckoutUrl: async (params: { customerExternalId: string; requestUrl: string }) => {
    polarState.checkoutCalls.push(params);
    return polarState.checkoutUrl;
  },
  createCustomerPortalUrl: async (params: { customerExternalId: string; requestUrl: string }) => {
    polarState.portalCalls.push(params);
    return polarState.portalUrl;
  },
  ingestAiUsage: async (params: {
    externalCustomerId: string;
    eventId: string;
    credits: number;
  }) => {
    polarState.ingestCalls.push(params);
  },
}));

mock.module("ai", () => ({
  ...actualAi,
  streamText: () => ({
    totalUsage: chatState.failUsage
      ? Promise.reject(new Error("usage unavailable"))
      : Promise.resolve(chatState.usage),
    toUIMessageStreamResponse(uiOptions: any) {
      const startMetadata = uiOptions.messageMetadata?.({ part: { type: "start" } }) ?? {};
      const finishMetadata = uiOptions.messageMetadata?.({ part: { type: "finish" } }) ?? {};
      const responseMessage = {
        id: chatState.responseId,
        role: "assistant",
        parts: [{ type: "text", text: chatState.replyText }],
        metadata: { ...startMetadata, ...finishMetadata },
      };
      const messages = [...(uiOptions.originalMessages ?? []), responseMessage];
      const stream = new ReadableStream({
        async start(controller) {
          try {
            await uiOptions.onFinish({
              isAborted: false,
              messages,
              responseMessage,
            });
            controller.enqueue(new TextEncoder().encode("stream-ok"));
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    },
  }),
}));

// Stand-in for Clerk: `Bearer user_<n>-token` maps to `user_<n>`; everything
// else is unauthenticated.
mock.module("./lib/auth", () => ({
  authenticateOAuthRequest: async (request: Request) => {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const match = token?.match(/^(user_\w+)-token$/);
    if (match) return { userId: match[1] };
    return null;
  },
}));

const { app, readinessProbe } = await import("./index");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type RequestOptions = {
  method?: string;
  token?: string;
  body?: unknown;
};

function makeRequest(path: string, options: RequestOptions = {}) {
  const headers = new Headers();
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);

  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
    body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }

  return app.request(path, { method: options.method ?? "GET", headers, body });
}

function addSession(row: {
  id: string;
  userId: string;
  title: string;
  createdAt?: Date;
  messages?: unknown;
}): FakeSession {
  const createdAt = row.createdAt ?? new Date("2026-12-01T10:00:00.000Z");
  const session: FakeSession = {
    id: row.id,
    userId: row.userId,
    title: row.title,
    messages: row.messages ?? [],
    createdAt,
    updatedAt: createdAt,
  };
  sessions.push(session);
  return session;
}

beforeEach(() => {
  sessions = [];
  idCounter = 0;
  dbState.failQuery = false;
  polarState.balance = 0;
  polarState.failBalanceCheck = false;
  polarState.checkoutCalls = [];
  polarState.portalCalls = [];
  polarState.ingestCalls = [];
  chatState.responseId = "assistant_reply_1";
  chatState.failUsage = false;
  resetRateLimits();
  readinessProbe.reset();
});

// ---------------------------------------------------------------------------
// Auth middleware
// ---------------------------------------------------------------------------

describe("authentication (requireAuth)", () => {
  test("GET /sessions without a token returns 401", async () => {
    const res = await makeRequest("/sessions");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized. Run /login to continue." });
  });

  test("GET /sessions with an invalid token returns 401", async () => {
    const res = await makeRequest("/sessions", { token: "not-a-real-token" });
    expect(res.status).toBe(401);
  });

  test("POST /sessions without a token returns 401", async () => {
    const res = await makeRequest("/sessions", {
      method: "POST",
      body: { title: "No auth" },
    });
    expect(res.status).toBe(401);
  });

  test("POST /chat without a token returns 401", async () => {
    const res = await makeRequest("/chat", { method: "POST", body: {} });
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// GET /sessions
// ---------------------------------------------------------------------------

describe("GET /sessions", () => {
  test("returns only the caller's sessions, newest first, as summaries without message content", async () => {
    addSession({
      id: "s_old",
      userId: "user_1",
      title: "Old chat",
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
      messages: [{ secret: "not returned by the list endpoint" }],
    });
    addSession({
      id: "s_new",
      userId: "user_1",
      title: "New chat",
      createdAt: new Date("2026-12-02T10:00:00.000Z"),
    });
    addSession({
      id: "s_other",
      userId: "user_2",
      title: "Someone else's chat",
      createdAt: new Date("2026-12-03T10:00:00.000Z"),
    });

    const res = await makeRequest("/sessions", { token: "user_1-token" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        id: "s_new",
        title: "New chat",
        createdAt: "2026-12-02T10:00:00.000Z",
        updatedAt: "2026-12-02T10:00:00.000Z",
        messageCount: 0,
        model: null,
        mode: null,
        creditsUsed: 0,
      },
      {
        id: "s_old",
        title: "Old chat",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
        messageCount: 1,
        model: null,
        mode: null,
        creditsUsed: 0,
      },
    ]);
  });

  test("derives model, mode, message count and credits used; supports limit/offset", async () => {
    addSession({
      id: "s_1",
      userId: "user_1",
      title: "First",
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
      messages: [
        {
          id: "m1",
          role: "assistant",
          parts: [],
          metadata: { mode: "BUILD", model: "gemini-3.5-flash-lite", credits: "not-a-number" },
        },
        {
          id: "m2",
          role: "assistant",
          parts: [],
          metadata: { mode: "BUILD", model: "gemini-3.5-flash-lite", credits: -3 },
        },
      ],
    });
    addSession({
      id: "s_2",
      userId: "user_1",
      title: "Second",
      createdAt: new Date("2026-12-02T10:00:00.000Z"),
      messages: [
        { id: "m1", role: "user", parts: [], metadata: { mode: "PLAN", model: "openai/gpt-oss-120b" } },
        {
          id: "m2",
          role: "assistant",
          parts: [],
          metadata: { mode: "PLAN", model: "openai/gpt-oss-120b", credits: 5 },
        },
        {
          id: "m3",
          role: "assistant",
          parts: [],
          metadata: { mode: "PLAN", model: "openai/gpt-oss-120b", credits: 2 },
        },
      ],
    });
    addSession({
      id: "s_3",
      userId: "user_1",
      title: "Third",
      createdAt: new Date("2026-12-03T10:00:00.000Z"),
    });

    const page = await makeRequest("/sessions?limit=1&offset=1", { token: "user_1-token" });
    expect(page.status).toBe(200);
    expect(await page.json()).toEqual([
      {
        id: "s_2",
        title: "Second",
        createdAt: "2026-12-02T10:00:00.000Z",
        updatedAt: "2026-12-02T10:00:00.000Z",
        messageCount: 3,
        model: "openai/gpt-oss-120b",
        mode: "PLAN",
        creditsUsed: 7,
      },
    ]);

    const invalid = await makeRequest("/sessions?limit=0", { token: "user_1-token" });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "Invalid query parameters" });

    const nonNumeric = await makeRequest("/sessions?offset=abc", { token: "user_1-token" });
    expect(nonNumeric.status).toBe(400);

    const pageTwo = await makeRequest("/sessions?limit=1&offset=2", { token: "user_1-token" });
    expect(pageTwo.status).toBe(200);
    expect(await pageTwo.json()).toEqual([
      {
        id: "s_1",
        title: "First",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
        messageCount: 2,
        model: "gemini-3.5-flash-lite",
        mode: "BUILD",
        creditsUsed: 0,
      },
    ]);
  });

  test("returns an empty list for a user with no sessions", async () => {
    const res = await makeRequest("/sessions", { token: "user_1-token" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// GET /sessions/:id
// ---------------------------------------------------------------------------

describe("GET /sessions/:id", () => {
  test("returns the caller's own session including messages", async () => {
    const session = addSession({
      id: "s_1",
      userId: "user_1",
      title: "My chat",
      messages: [{ role: "user", text: "hi" }],
    });

    const res = await makeRequest("/sessions/s_1", { token: "user_1-token" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(JSON.parse(JSON.stringify(session)));
  });

  test("returns 404 when the session belongs to another user", async () => {
    addSession({ id: "s_2", userId: "user_2", title: "Not yours" });

    const res = await makeRequest("/sessions/s_2", { token: "user_1-token" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Session not found" });
  });

  test("returns 404 for an unknown session id", async () => {
    const res = await makeRequest("/sessions/does_not_exist", { token: "user_1-token" });
    expect(res.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /sessions (credits gate + validation + create)
// ---------------------------------------------------------------------------

describe("POST /sessions", () => {
  test("returns 402 when the user has no credits", async () => {
    polarState.balance = 0;

    const res = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "Blocked" },
    });

    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({
      error: "No credits remaining. Run /upgrade to buy more credits.",
    });
    expect(sessions).toHaveLength(0);
  });

  test("returns 503 when the credits balance cannot be checked", async () => {
    polarState.failBalanceCheck = true;

    const res = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "Polar down" },
    });

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Unable to verify credits balance right now." });
  });

  test("returns 400 when the title is missing or not a string", async () => {
    polarState.balance = 100;

    const wrongType = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: 123 },
    });
    expect(wrongType.status).toBe(400);
    expect(await wrongType.json()).toEqual({ error: "Invalid request body" });

    const missing = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: {},
    });
    expect(missing.status).toBe(400);
    expect(sessions).toHaveLength(0);
  });

  test("creates a session owned by the caller and returns 201", async () => {
    polarState.balance = 100;

    const res = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "Debug my build" },
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      id: string;
      userId: string;
      title: string;
      messages: unknown;
    };
    expect(body.id).toBe("session_1");
    expect(body.userId).toBe("user_1");
    expect(body.title).toBe("Debug my build");
    expect(body.messages).toEqual([]);
    expect(sessions).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Billing routes
// ---------------------------------------------------------------------------

describe("billing routes", () => {
  test("POST /billing/checkout requires auth", async () => {
    const res = await makeRequest("/billing/checkout", { method: "POST" });
    expect(res.status).toBe(401);
  });

  test("POST /billing/checkout returns a Polar checkout URL for the caller", async () => {
    const res = await makeRequest("/billing/checkout", {
      method: "POST",
      token: "user_1-token",
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: polarState.checkoutUrl });
    expect(polarState.checkoutCalls).toHaveLength(1);
    expect(polarState.checkoutCalls[0]!.customerExternalId).toBe("user_1");
    expect(polarState.checkoutCalls[0]!.requestUrl.endsWith("/billing/checkout")).toBe(true);
  });

  test("POST /billing/portal requires auth", async () => {
    const res = await makeRequest("/billing/portal", { method: "POST" });
    expect(res.status).toBe(401);
  });

  test("POST /billing/portal returns a Polar customer portal URL for the caller", async () => {
    const res = await makeRequest("/billing/portal", {
      method: "POST",
      token: "user_2-token",
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: polarState.portalUrl });
    expect(polarState.portalCalls).toHaveLength(1);
    expect(polarState.portalCalls[0]!.customerExternalId).toBe("user_2");
    expect(polarState.portalCalls[0]!.requestUrl.endsWith("/billing/portal")).toBe(true);
  });

  test("GET /billing/success is public and links back to the dashboard when CORS_ORIGIN is set", async () => {
    const res = await makeRequest("/billing/success");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("Payment complete");
    expect(html).toContain('href="https://dashboard.test/dashboard/billing"');
    expect(html).toContain('name="robots" content="noindex"');
  });
});

// ---------------------------------------------------------------------------
// Health endpoints (Session 3)
// ---------------------------------------------------------------------------

describe("health endpoints", () => {
  test("GET /healthz returns ok without auth", async () => {
    const res = await makeRequest("/healthz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  test("GET /version exposes a valid Render commit SHA and ignores junk", async () => {
    const original = process.env.RENDER_GIT_COMMIT;
    try {
      delete process.env.RENDER_GIT_COMMIT;
      const none = await makeRequest("/version");
      expect(none.status).toBe(200);
      expect(await none.json()).toEqual({
        commit: null,
        monitoring: { sentry: false },
      });

      process.env.RENDER_GIT_COMMIT = "152e32501e4d58a57f45ce1d1d599b824a5ba7ce";
      const live = await makeRequest("/version");
      expect(await live.json()).toEqual({
        commit: "152e32501e4d58a57f45ce1d1d599b824a5ba7ce",
        monitoring: { sentry: false },
      });

      process.env.RENDER_GIT_COMMIT = "not-a-sha";
      const invalid = await makeRequest("/version");
      expect(await invalid.json()).toEqual({
        commit: null,
        monitoring: { sentry: false },
      });
    } finally {
      if (original === undefined) delete process.env.RENDER_GIT_COMMIT;
      else process.env.RENDER_GIT_COMMIT = original;
    }
  });

  test("GET /readyz returns ok when the database answers", async () => {
    const res = await makeRequest("/readyz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", checks: { database: "ok" } });
  });

  test("GET /readyz returns 503 when the database fails", async () => {
    dbState.failQuery = true;

    const originalError = console.error;
    console.error = () => {};
    try {
      const res = await makeRequest("/readyz");
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ status: "error", checks: { database: "error" } });
    } finally {
      console.error = originalError;
    }
  });
});

// ---------------------------------------------------------------------------
// Request id, security headers, JSON logging (Session 3)
// ---------------------------------------------------------------------------

describe("request id, security headers and logging", () => {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  test("adds a generated X-Request-Id and security headers", async () => {
    const res = await makeRequest("/healthz");
    expect(res.headers.get("x-request-id")).toMatch(uuidPattern);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  test("echoes a valid incoming X-Request-Id", async () => {
    const res = await app.request("/healthz", {
      headers: { "x-request-id": "cli-request-12345" },
    });
    expect(res.headers.get("x-request-id")).toBe("cli-request-12345");
  });

  test("replaces an unsafe incoming X-Request-Id", async () => {
    const res = await app.request("/healthz", {
      headers: { "x-request-id": "bad id with spaces" },
    });
    const id = res.headers.get("x-request-id");
    expect(id).not.toBe("bad id with spaces");
    expect(id).toMatch(uuidPattern);
  });

  test("401 responses also carry X-Request-Id", async () => {
    const res = await makeRequest("/sessions");
    expect(res.status).toBe(401);
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  test("logs one JSON line per request", async () => {
    const originalLog = console.log;
    const lines: string[] = [];
    console.log = (...args: unknown[]) => {
      lines.push(args.map(String).join(" "));
    };

    try {
      const res = await app.request("/healthz", {
        headers: { "x-request-id": "log-test-12345" },
      });
      expect(res.status).toBe(200);
    } finally {
      console.log = originalLog;
    }

    const parsed = lines
      .map((line) => {
        try {
          return JSON.parse(line) as Record<string, unknown>;
        } catch {
          return null;
        }
      })
      .filter((entry): entry is Record<string, unknown> => entry !== null);

    const requestLog = parsed.find(
      (entry) => entry.msg === "request" && entry.requestId === "log-test-12345",
    );
    expect(requestLog).toBeDefined();
    expect(requestLog!.method).toBe("GET");
    expect(requestLog!.path).toBe("/healthz");
    expect(requestLog!.status).toBe(200);
    expect(typeof requestLog!.durationMs).toBe("number");
  });
});

// ---------------------------------------------------------------------------
// CORS (Session 3): only configured browser origins are allowed
// ---------------------------------------------------------------------------

describe("CORS", () => {
  test("allows a configured origin", async () => {
    const res = await app.request("/healthz", {
      headers: { Origin: "https://dashboard.test" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe("https://dashboard.test");
  });

  test("does not allow an unknown origin", async () => {
    const res = await app.request("/healthz", {
      headers: { Origin: "https://evil.test" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("answers preflight requests for a configured origin", async () => {
    const res = await app.request("/sessions", {
      method: "OPTIONS",
      headers: {
        Origin: "https://preview.test",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("https://preview.test");
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });
});

// ---------------------------------------------------------------------------
// Request body limit (Session 3)
// ---------------------------------------------------------------------------

describe("request body limit", () => {
  test("rejects a JSON body larger than 1 MB with 413", async () => {
    polarState.balance = 100;
    const hugeTitle = "a".repeat(1024 * 1024 + 100);

    const res = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: hugeTitle },
    });

    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "Request body is too large" });
    expect(sessions).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Readiness cache (security hardening)
// ---------------------------------------------------------------------------

describe("readiness caching", () => {
  test("serves the cached /readyz result within the 10 s TTL", async () => {
    dbState.failQuery = true;
    const originalError = console.error;
    console.error = () => {};

    try {
      const first = await makeRequest("/readyz");
      expect(first.status).toBe(503);

      // The database recovers, but the cached failure is still served...
      dbState.failQuery = false;
      const second = await makeRequest("/readyz");
      expect(second.status).toBe(503);

      // ...until the cache is cleared (in production: 10 s later).
      readinessProbe.reset();
      const third = await makeRequest("/readyz");
      expect(third.status).toBe(200);
    } finally {
      console.error = originalError;
    }
  });
});

// ---------------------------------------------------------------------------
// Rate limits & daily budgets (security hardening)
// ---------------------------------------------------------------------------

describe("rate limits and daily budgets", () => {
  test("POST /chat allows 20 requests/min per user, then 429 with Retry-After", async () => {
    polarState.balance = 0; // 402 responses count; no AI call is made

    for (let i = 0; i < LIMITS.chatPerMinute; i++) {
      const res = await makeRequest("/chat", { method: "POST", token: "user_1-token", body: {} });
      expect(res.status).toBe(402);
    }

    const blocked = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: {},
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await blocked.json()).toEqual({
      error: "Too many requests. Please try again shortly.",
    });

    // A different user has a separate bucket.
    const otherUser = await makeRequest("/chat", {
      method: "POST",
      token: "user_2-token",
      body: {},
    });
    expect(otherUser.status).toBe(402);
  });

  test("POST /chat hits the per-user daily cap", async () => {
    polarState.balance = 0;
    const originalLog = console.log;
    console.log = () => {};

    try {
      for (let sent = 0; sent < LIMITS.chatDailyPerUser; sent++) {
        if (sent > 0 && sent % LIMITS.chatPerMinute === 0) resetWindowRateLimits();
        const res = await makeRequest("/chat", {
          method: "POST",
          token: "user_1-token",
          body: {},
        });
        expect(res.status).toBe(402);
      }

      resetWindowRateLimits();
      const blocked = await makeRequest("/chat", {
        method: "POST",
        token: "user_1-token",
        body: {},
      });
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("retry-after")).toBeTruthy();
      expect(await blocked.json()).toEqual({
        error: "Daily chat limit reached. Please try again tomorrow (UTC).",
      });
    } finally {
      console.log = originalLog;
    }
  });

  test("POST /chat hits the shared global daily cap across users", async () => {
    polarState.balance = 0;
    const originalLog = console.log;
    console.log = () => {};

    try {
      let sent = 0;
      for (let user = 1; sent < LIMITS.chatDailyGlobal; user++) {
        for (let i = 0; i < LIMITS.chatDailyPerUser && sent < LIMITS.chatDailyGlobal; i++) {
          if (sent > 0 && sent % LIMITS.chatPerMinute === 0) resetWindowRateLimits();
          const res = await makeRequest("/chat", {
            method: "POST",
            token: `user_${user}-token`,
            body: {},
          });
          expect(res.status).toBe(402);
          sent++;
        }
        resetWindowRateLimits();
      }

      const blocked = await makeRequest("/chat", {
        method: "POST",
        token: "user_999-token",
        body: {},
      });
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("retry-after")).toBeTruthy();
      expect(await blocked.json()).toEqual({
        error: "The demo has reached its daily chat limit. Please try again tomorrow (UTC).",
      });
    } finally {
      console.log = originalLog;
    }
  });

  test("POST /sessions allows 20 creations/min per user, then 429", async () => {
    polarState.balance = 0; // 402 before validation; no session gets created

    for (let i = 0; i < LIMITS.sessionsCreatePerMinute; i++) {
      const res = await makeRequest("/sessions", {
        method: "POST",
        token: "user_1-token",
        body: { title: "x" },
      });
      expect(res.status).toBe(402);
    }

    const blocked = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "x" },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });

  test("POST /billing/checkout allows 3 attempts/hour per user, then 429", async () => {
    for (let i = 0; i < LIMITS.checkoutPerHour; i++) {
      const res = await makeRequest("/billing/checkout", {
        method: "POST",
        token: "user_1-token",
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ url: polarState.checkoutUrl });
    }

    const blocked = await makeRequest("/billing/checkout", {
      method: "POST",
      token: "user_1-token",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(await blocked.json()).toEqual({
      error: "Too many checkout attempts. Please try again later.",
    });
    expect(polarState.checkoutCalls).toHaveLength(LIMITS.checkoutPerHour);
  });
});

// ---------------------------------------------------------------------------
// Input caps (security hardening)
// ---------------------------------------------------------------------------

describe("input caps", () => {
  test("POST /sessions rejects titles longer than 200 chars or blank", async () => {
    polarState.balance = 100;

    const tooLong = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "a".repeat(201) },
    });
    expect(tooLong.status).toBe(400);
    expect(await tooLong.json()).toEqual({ error: "Invalid request body" });

    const blank = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "   " },
    });
    expect(blank.status).toBe(400);

    const atLimit = await makeRequest("/sessions", {
      method: "POST",
      token: "user_1-token",
      body: { title: "a".repeat(200) },
    });
    expect(atLimit.status).toBe(201);
  });

  test("POST /chat rejects oversized message payloads", async () => {
    polarState.balance = 100;

    const res = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: {
        id: "s_any",
        messages: [
          { id: "m1", role: "user", parts: [{ type: "text", text: "x".repeat(200_001) }] },
        ],
        mode: "BUILD",
        model: "gemini-3.5-flash-lite",
      },
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid request body" });
  });

  test("POST /chat rejects more than 100 messages", async () => {
    polarState.balance = 100;
    const messages = Array.from({ length: 101 }, (_, index) => ({
      id: `m${index}`,
      role: "user",
      parts: [],
    }));

    const res = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: { id: "s_any", messages, mode: "BUILD", model: "gemini-3.5-flash-lite" },
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid request body" });
  });
});

// ---------------------------------------------------------------------------
// Web dashboard support (Session 8): balance endpoint, friendly model errors,
// auth callback hardening
// ---------------------------------------------------------------------------

describe("GET /billing/balance (Session 8)", () => {
  test("requires auth", async () => {
    const res = await makeRequest("/billing/balance");
    expect(res.status).toBe(401);
  });

  test("returns the Polar credits balance for the caller", async () => {
    polarState.balance = 321;

    const res = await makeRequest("/billing/balance", { token: "user_2-token" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ credits: 321 });
  });

  test("returns 503 when Polar fails", async () => {
    polarState.failBalanceCheck = true;
    const originalError = console.error;
    console.error = () => {};

    try {
      const res = await makeRequest("/billing/balance", { token: "user_1-token" });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({
        error: "Unable to fetch credits balance right now.",
      });
    } finally {
      console.error = originalError;
    }
  });
});

describe("model availability before calling the AI provider (Session 8)", () => {
  test("returns a friendly 400 for a model without a configured key", async () => {
    polarState.balance = 100;

    const res = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: {
        id: "s_any",
        messages: [{ id: "m1", role: "user", parts: [] }],
        mode: "BUILD",
        model: "claude-opus-4-6",
      },
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "This model isn't available on this server. Pick another model from /models.",
    });
  });

  test("configured Gemini model still requires credits (402, not a model error)", async () => {
    polarState.balance = 0;

    const res = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: {
        id: "s_any",
        messages: [{ id: "m1", role: "user", parts: [] }],
        mode: "BUILD",
        model: "gemini-3.5-flash-lite",
      },
    });

    expect(res.status).toBe(402);
  });
});

describe("auth callback relay (Session 8 hardening)", () => {
  const encodeState = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");

  test("relays a valid state to the loopback CLI port", async () => {
    const state = encodeState({ port: 4567, nonce: "n" });

    const res = await app.request(`/auth/callback?code=abc&state=${state}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(
      `http://localhost:4567/callback?code=abc&state=${state}`,
    );
  });

  test("rejects missing parameters and invalid state", async () => {
    const missing = await app.request("/auth/callback");
    expect(missing.status).toBe(400);
    expect(await missing.text()).toBe("Missing authorization code or state");

    const invalid = await app.request("/auth/callback?code=x&state=not-base64-json");
    expect(invalid.status).toBe(400);
    expect(await invalid.text()).toBe("Invalid authentication state");
  });

  test("rejects ports outside 1024-65535, non-integers and non-numbers", async () => {
    for (const port of [80, 65536, 4567.5, "4567", -1]) {
      const state = encodeState({ port, nonce: "n" });
      const res = await app.request(`/auth/callback?code=abc&state=${state}`);
      expect(res.status).toBe(400);
      expect(await res.text()).toBe("Invalid authentication state");
    }
  });

  test("passes through an OAuth error parameter", async () => {
    const res = await app.request("/auth/callback?error=access_denied");
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("access_denied");
  });
});

// ---------------------------------------------------------------------------
// Session 9: persist usage credits on replies so the dashboard can show cost
// ---------------------------------------------------------------------------

describe("chat usage accounting (Session 9)", () => {
  const chatBody = {
    id: "s_chat",
    mode: "BUILD",
    model: "gemini-3.5-flash-lite",
    messages: [
      { id: "user_msg_1", role: "user", parts: [{ type: "text", text: "Hello" }] },
    ],
  };

  test("saves usage and credits on the assistant reply, then ingests usage once", async () => {
    polarState.balance = 100;
    addSession({ id: "s_chat", userId: "user_1", title: "Chat", messages: [] });

    const res = await makeRequest("/chat", {
      method: "POST",
      token: "user_1-token",
      body: chatBody,
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("stream-ok");

    // 100k input + 100k output tokens on gemini-3.5-flash-lite = $0.28 = 28 credits.
    const saved = sessions.find((s) => s.id === "s_chat")!;
    const messages = saved.messages as Array<{ id: string; metadata?: Record<string, unknown> }>;
    const reply = messages.find((m) => m.id === "assistant_reply_1");
    expect(reply?.metadata?.credits).toBe(28);
    expect(reply?.metadata?.usage).toEqual(chatState.usage);
    expect(reply?.metadata?.model).toBe("gemini-3.5-flash-lite");
    expect(reply?.metadata?.mode).toBe("BUILD");
    expect(typeof reply?.metadata?.durationMs).toBe("number");

    expect(polarState.ingestCalls).toEqual([
      {
        externalCustomerId: "user_1",
        eventId: "chat-message:assistant_reply_1",
        credits: 28,
      },
    ]);

    const list = await makeRequest("/sessions", { token: "user_1-token" });
    expect(list.status).toBe(200);
    expect(await list.json()).toEqual([
      expect.objectContaining({
        id: "s_chat",
        messageCount: 2,
        model: "gemini-3.5-flash-lite",
        mode: "BUILD",
        creditsUsed: 28,
      }),
    ]);
  });

  test("still saves the reply when usage is unavailable, without charging", async () => {
    polarState.balance = 100;
    chatState.failUsage = true;
    addSession({ id: "s_chat", userId: "user_1", title: "Chat", messages: [] });
    const originalError = console.error;
    console.error = () => {};

    try {
      const res = await makeRequest("/chat", {
        method: "POST",
        token: "user_1-token",
        body: chatBody,
      });
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("stream-ok");
    } finally {
      console.error = originalError;
    }

    const saved = sessions.find((s) => s.id === "s_chat")!;
    const messages = saved.messages as Array<{ id: string; metadata?: Record<string, unknown> }>;
    const reply = messages.find((m) => m.id === "assistant_reply_1");
    expect(reply).toBeDefined();
    expect(reply?.metadata?.credits).toBeUndefined();
    expect(reply?.metadata?.usage).toBeUndefined();
    expect(polarState.ingestCalls).toEqual([]);
  });
});
