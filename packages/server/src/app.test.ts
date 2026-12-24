import { beforeEach, describe, expect, mock, test } from "bun:test";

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

const fakeDb = {
  session: {
    findMany: async (args: any) => {
      const rows = sessions
        .filter((session) => session.userId === args?.where?.userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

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
  },
};

const polarState = {
  balance: 0,
  failBalanceCheck: false,
  checkoutUrl: "https://polar.test/checkout/abc",
  portalUrl: "https://polar.test/portal/abc",
  checkoutCalls: [] as Array<{ customerExternalId: string; requestUrl: string }>,
  portalCalls: [] as Array<{ customerExternalId: string; requestUrl: string }>,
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
  ingestAiUsage: async () => {},
}));

// Stand-in for Clerk: two fake bearer tokens map to two users, everything else
// is unauthenticated.
mock.module("./lib/auth", () => ({
  authenticateOAuthRequest: async (request: Request) => {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (token === "user_1-token") return { userId: "user_1" };
    if (token === "user_2-token") return { userId: "user_2" };
    return null;
  },
}));

const { app } = await import("./index");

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
  polarState.balance = 0;
  polarState.failBalanceCheck = false;
  polarState.checkoutCalls = [];
  polarState.portalCalls = [];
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
  test("returns only the caller's sessions, newest first, with list fields only", async () => {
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
      { id: "s_new", title: "New chat", createdAt: "2026-12-02T10:00:00.000Z" },
      { id: "s_old", title: "Old chat", createdAt: "2026-12-01T10:00:00.000Z" },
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

  test("GET /billing/success is public and returns the confirmation text", async () => {
    const res = await makeRequest("/billing/success");
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("Done. You can close this tab and return to Nightcli.");
  });
});
