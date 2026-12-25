import { createClerkClient } from "@clerk/backend";
import { env } from "../config";

const clerkClient = createClerkClient({
  secretKey: env.CLERK_SECRET_KEY,
  publishableKey: env.CLERK_PUBLISHABLE_KEY,
});

export async function authenticateOAuthRequest(request: Request) {
  // CLI sends a Clerk OAuth access token (PKCE login); the web dashboard sends
  // the Clerk session token. Accept both and nothing else.
  const requestState = await clerkClient.authenticateRequest(request, {
    acceptsToken: ["oauth_token", "session_token"],
  });

  if (!requestState.isAuthenticated) {
    return null;
  }

  const auth = requestState.toAuth();
  if (
    (auth.tokenType !== "oauth_token" && auth.tokenType !== "session_token") ||
    !auth.userId
  ) {
    return null;
  }

  return { userId: auth.userId };
}
