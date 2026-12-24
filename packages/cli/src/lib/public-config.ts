// Public defaults baked into the published CLI package.
// These are NOT secrets: the API URL, Clerk Frontend API domain and OAuth
// client ID are all sent to the browser during login.
// Local development overrides them through the repo root .env
// (API_URL, CLERK_FRONTEND_API, CLERK_OAUTH_CLIENT_ID).

export const PUBLIC_CLI_DEFAULTS = {
  apiUrl: "https://nightcli-api-niraj.onrender.com",
  clerkFrontendApi: "https://ultimate-bobcat-4487.clerk.accounts.dev",
  clerkOAuthClientId: "b1Cmhm31gv5w9YFW",
} as const;

export type CliConfig = {
  apiUrl: string;
  clerkFrontendApi: string;
  clerkOAuthClientId: string;
};

type Env = Record<string, string | undefined>;

export function getCliConfig(env: Env = process.env): CliConfig {
  return {
    apiUrl: env.API_URL || PUBLIC_CLI_DEFAULTS.apiUrl,
    clerkFrontendApi: env.CLERK_FRONTEND_API || PUBLIC_CLI_DEFAULTS.clerkFrontendApi,
    clerkOAuthClientId: env.CLERK_OAUTH_CLIENT_ID || PUBLIC_CLI_DEFAULTS.clerkOAuthClientId,
  };
}
