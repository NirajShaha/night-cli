import { describe, expect, test } from "bun:test";
import { getCliConfig, PUBLIC_CLI_DEFAULTS } from "./public-config";

describe("getCliConfig", () => {
  test("falls back to the baked public defaults when env is empty", () => {
    const config = getCliConfig({});
    expect(config.apiUrl).toBe("https://nightcli-api-niraj.onrender.com");
    expect(config.apiUrl).toBe(PUBLIC_CLI_DEFAULTS.apiUrl);
    expect(config.clerkFrontendApi).toBe(PUBLIC_CLI_DEFAULTS.clerkFrontendApi);
    expect(config.clerkOAuthClientId).toBe(PUBLIC_CLI_DEFAULTS.clerkOAuthClientId);
    expect(config.clerkFrontendApi.length).toBeGreaterThan(0);
    expect(config.clerkOAuthClientId.length).toBeGreaterThan(0);
  });

  test("env overrides every default (local development)", () => {
    const config = getCliConfig({
      API_URL: "http://localhost:3000",
      CLERK_FRONTEND_API: "https://local.clerk.test",
      CLERK_OAUTH_CLIENT_ID: "local-client-id",
    });
    expect(config).toEqual({
      apiUrl: "http://localhost:3000",
      clerkFrontendApi: "https://local.clerk.test",
      clerkOAuthClientId: "local-client-id",
    });
  });

  test("empty env strings fall back to defaults", () => {
    const config = getCliConfig({
      API_URL: "",
      CLERK_FRONTEND_API: "",
      CLERK_OAUTH_CLIENT_ID: "",
    });
    expect(config).toEqual(PUBLIC_CLI_DEFAULTS);
  });
});
