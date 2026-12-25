import type { SessionDetail, SessionSummary } from "@/lib/api";

const DAY_MS = 86_400_000;

function iso(daysAgo: number, hoursAgo = 0) {
  return new Date(
    Date.now() - daysAgo * DAY_MS - hoursAgo * 3_600_000,
  ).toISOString();
}

type DemoSessionSeed = {
  title: string;
  model: string;
  mode: "BUILD" | "PLAN";
  messages: number;
  credits: number;
  daysAgo: number;
  hoursAgo: number;
};

const DEMO_SEEDS: DemoSessionSeed[] = [
  { title: "Refactor the auth middleware to verify JWTs", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 6, credits: 9, daysAgo: 0, hoursAgo: 1 },
  { title: "Explain the Prisma schema and migrations", model: "gemini-3.6-flash", mode: "PLAN", messages: 4, credits: 12, daysAgo: 0, hoursAgo: 4 },
  { title: "Add rate limiting to the API routes", model: "openai/gpt-oss-120b", mode: "BUILD", messages: 12, credits: 18, daysAgo: 1, hoursAgo: 2 },
  { title: "Why is my Docker build slow?", model: "qwen/qwen3.8-27b", mode: "PLAN", messages: 3, credits: 4, daysAgo: 2, hoursAgo: 5 },
  { title: "Write tests for the credits math", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 8, credits: 11, daysAgo: 3, hoursAgo: 1 },
  { title: "Add pagination to the sessions endpoint", model: "openai/gpt-oss-20b", mode: "BUILD", messages: 10, credits: 7, daysAgo: 4, hoursAgo: 3 },
  { title: "Explain how Clerk OAuth works in the CLI", model: "gemini-3.5-flash-lite", mode: "PLAN", messages: 4, credits: 3, daysAgo: 5, hoursAgo: 2 },
  { title: "Fix the CORS preflight for the dashboard", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 6, credits: 5, daysAgo: 6, hoursAgo: 6 },
  { title: "Draft the learning log for Session 6", model: "openai/gpt-oss-120b", mode: "PLAN", messages: 2, credits: 2, daysAgo: 7, hoursAgo: 1 },
  { title: "Explain the Polar credits meter flow", model: "gemini-3.6-flash", mode: "PLAN", messages: 6, credits: 14, daysAgo: 8, hoursAgo: 4 },
  { title: "Add input caps to the chat endpoint", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 8, credits: 9, daysAgo: 9, hoursAgo: 2 },
  { title: "Find unused exports in the server package", model: "qwen/qwen3.8-27b", mode: "PLAN", messages: 4, credits: 3, daysAgo: 10, hoursAgo: 5 },
  { title: "Set up the Postgres service in docker-compose", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 10, credits: 12, daysAgo: 11, hoursAgo: 1 },
  { title: "Review the Prisma migration for indexes", model: "openai/gpt-oss-120b", mode: "PLAN", messages: 4, credits: 4, daysAgo: 12, hoursAgo: 3 },
  { title: "Add request IDs to every API response", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 12, credits: 15, daysAgo: 13, hoursAgo: 2 },
  { title: "Why does /readyz cache its result for 10 seconds?", model: "gemini-3.5-flash-lite", mode: "PLAN", messages: 2, credits: 1, daysAgo: 14, hoursAgo: 7 },
  { title: "Write the CLI README and install steps", model: "openai/gpt-oss-20b", mode: "PLAN", messages: 6, credits: 5, daysAgo: 15, hoursAgo: 2 },
  { title: "Add a 1 MB body limit middleware", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 6, credits: 6, daysAgo: 16, hoursAgo: 4 },
  { title: "Explain the tool contracts in shared/schemas.ts", model: "gemini-3.6-flash", mode: "PLAN", messages: 4, credits: 10, daysAgo: 17, hoursAgo: 1 },
  { title: "Create a health check endpoint", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 6, credits: 4, daysAgo: 18, hoursAgo: 3 },
  { title: "Which model is best for refactoring?", model: "openai/gpt-oss-120b", mode: "PLAN", messages: 2, credits: 1, daysAgo: 19, hoursAgo: 6 },
  { title: "Set up the Bun workspace scripts", model: "gemini-3.5-flash-lite", mode: "BUILD", messages: 8, credits: 7, daysAgo: 20, hoursAgo: 2 },
  { title: "Explain the project structure to me", model: "gemini-3.5-flash-lite", mode: "PLAN", messages: 4, credits: 2, daysAgo: 21, hoursAgo: 5 },
];

export const DEMO_SESSIONS: SessionSummary[] = DEMO_SEEDS.map((seed, index) => ({
  id: `demo_${index + 1}`,
  title: seed.title,
  createdAt: iso(seed.daysAgo, seed.hoursAgo),
  updatedAt: iso(seed.daysAgo, seed.hoursAgo),
  model: seed.model,
  mode: seed.mode,
  messageCount: seed.messages,
  creditsUsed: seed.credits,
}));

export type OverviewDemo = {
  credits: number;
  sessions: SessionSummary[];
};

export const DEMO_OVERVIEW: OverviewDemo = {
  credits: 982,
  sessions: DEMO_SESSIONS.slice(0, 5),
};

export const DEMO_BALANCE = { credits: 982 };

const first = DEMO_SESSIONS[0]!;

export const DEMO_SESSION_DETAIL: SessionDetail = {
  id: first.id,
  title: first.title,
  createdAt: first.createdAt,
  updatedAt: first.updatedAt,
  messages: [
    {
      id: "demo_m1",
      role: "user",
      parts: [
        {
          type: "text",
          text: "Refactor the auth middleware so it verifies JWTs, and add tests for both token types.",
        },
      ],
      metadata: { mode: "BUILD", model: "gemini-3.5-flash-lite" },
    },
    {
      id: "demo_m2",
      role: "assistant",
      parts: [
        { type: "step-start" },
        {
          type: "text",
          text: "I'll inspect the auth middleware and the current test setup first.",
        },
        {
          type: "tool-listDirectory",
          toolCallId: "call_1",
          state: "output-available",
          input: { path: "packages/server/src" },
          output: { entries: ["index.ts", "lib", "middleware", "routes"] },
        },
        {
          type: "tool-readFile",
          toolCallId: "call_2",
          state: "output-available",
          input: { path: "packages/server/src/lib/auth.ts" },
          output: { content: "..." },
        },
        {
          type: "text",
          text: "Done. `requireAuth` now accepts **Clerk OAuth tokens** from the CLI and **session tokens** from the dashboard, and rejects everything else with a 401. Two new tests cover the session-token path and the invalid-token path.",
        },
      ],
      metadata: {
        mode: "BUILD",
        model: "gemini-3.5-flash-lite",
        durationMs: 8420,
        credits: 4,
        usage: { inputTokens: 8200, outputTokens: 1450, totalTokens: 9650 },
      },
    },
    {
      id: "demo_m3",
      role: "user",
      parts: [
        { type: "text", text: "Does the error path still return 401?" },
      ],
      metadata: { mode: "BUILD", model: "gemini-3.5-flash-lite" },
    },
    {
      id: "demo_m4",
      role: "assistant",
      parts: [
        { type: "step-start" },
        {
          type: "text",
          text: "Yes. When Clerk rejects the token, `requireAuth` returns 401 with `{\"error\":\"Unauthorized. Run /login to continue.\"}`. Missing and invalid tokens take the same path.",
        },
      ],
      metadata: {
        mode: "BUILD",
        model: "gemini-3.5-flash-lite",
        durationMs: 2150,
        credits: 2,
        usage: { inputTokens: 1900, outputTokens: 420, totalTokens: 2320 },
      },
    },
    {
      id: "demo_m5",
      role: "user",
      parts: [
        { type: "text", text: "Great — add a test for the callback port range too." },
      ],
      metadata: { mode: "BUILD", model: "gemini-3.5-flash-lite" },
    },
    {
      id: "demo_m6",
      role: "assistant",
      parts: [
        { type: "step-start" },
        {
          type: "text",
          text: "Added. `/auth/callback` now requires an integer port between 1024 and 65535, and the test checks 80, 65536, 4567.5, \"4567\" and -1 — all return 400 with \"Invalid authentication state\".",
        },
      ],
      metadata: {
        mode: "BUILD",
        model: "gemini-3.5-flash-lite",
        durationMs: 4310,
        credits: 3,
        usage: { inputTokens: 6100, outputTokens: 980, totalTokens: 7080 },
      },
    },
  ],
};
