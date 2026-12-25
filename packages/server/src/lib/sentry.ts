import * as Sentry from "@sentry/bun";

type SentryEnv = {
  SENTRY_DSN?: string;
  SENTRY_ENVIRONMENT?: string;
};

/**
 * Build SDK options from validated env. Release is the deployed git commit
 * (Render injects RENDER_GIT_COMMIT; SENTRY_RELEASE is a local override).
 * Errors only: tracing is off and no PII is attached by default.
 */
export function buildSentryOptions(
  env: SentryEnv,
  runtimeEnv: Record<string, string | undefined> = process.env,
) {
  const dsn = env.SENTRY_DSN?.trim() || undefined;
  const release =
    runtimeEnv.RENDER_GIT_COMMIT?.trim() ||
    runtimeEnv.SENTRY_RELEASE?.trim() ||
    undefined;
  const environment =
    env.SENTRY_ENVIRONMENT?.trim() ||
    (runtimeEnv.NODE_ENV === "production" ? "production" : "development");

  return {
    dsn,
    release,
    environment,
    tracesSampleRate: 0,
    sendDefaultPii: false,
  };
}

let enabled = false;

/** Initialise Sentry once; a missing DSN leaves the SDK as a no-op. */
export function initSentry(
  env: SentryEnv,
  runtimeEnv: Record<string, string | undefined> = process.env,
) {
  const options = buildSentryOptions(env, runtimeEnv);
  if (!options.dsn) return false;

  Sentry.init({ ...options, dsn: options.dsn });
  enabled = true;
  return true;
}

export function isSentryEnabled() {
  return enabled;
}

export type CaptureContext = {
  requestId?: string;
  userId?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
};

/** Capture an exception with safe context (no emails, tokens or message bodies). */
export function captureException(
  error: unknown,
  context: CaptureContext = {},
) {
  if (!enabled) return;

  Sentry.withScope((scope) => {
    if (context.requestId) scope.setTag("request_id", context.requestId);
    if (context.userId) scope.setUser({ id: context.userId });
    for (const [key, value] of Object.entries(context.tags ?? {})) {
      scope.setTag(key, value);
    }
    if (context.extra) scope.setContext("extra", context.extra);
    Sentry.captureException(error);
  });
}

/** Test helper — production never calls this. */
export function resetSentryForTests() {
  enabled = false;
}
