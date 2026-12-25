"use client";

import { useMemo } from "react";
import { useAuth } from "@clerk/nextjs";
import { hc } from "hono/client";
import type { AppType } from "@nightcli/server";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

/**
 * Typed Hono RPC client for the browser. Each request carries the Clerk
 * session token, which the API accepts alongside CLI OAuth tokens.
 */
export function useApiClient() {
  const { getToken } = useAuth();

  return useMemo(
    () =>
      hc<AppType>(API_URL, {
        fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
          const token = await getToken();
          const headers = new Headers(init?.headers);
          if (token) headers.set("authorization", `Bearer ${token}`);
          return fetch(input, { ...init, headers });
        }) as typeof fetch,
      }),
    [getToken],
  );
}

export type SessionSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  model: string | null;
  mode: string | null;
  messageCount: number;
  creditsUsed: number;
};

export type MessagePart = {
  type?: string;
  text?: string;
  toolName?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

export type MessageMetadata = {
  mode?: string;
  model?: string;
  durationMs?: number;
  credits?: number;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
};

export type StoredMessage = {
  id?: string;
  role?: string;
  parts?: MessagePart[];
  metadata?: MessageMetadata;
};

export type SessionDetail = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: unknown;
};

/** Stored messages are JSON from the database — validate the array shape. */
export function asStoredMessages(messages: unknown): StoredMessage[] {
  if (!Array.isArray(messages)) return [];
  return messages.filter(
    (message): message is StoredMessage =>
      Boolean(message) && typeof message === "object",
  );
}

export function sumCreditsUsed(messages: StoredMessage[]): number {
  return messages.reduce((total, message) => {
    const credits = message.metadata?.credits;
    return typeof credits === "number" && Number.isFinite(credits) && credits > 0
      ? total + credits
      : total;
  }, 0);
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function readError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: string };
    if (body.error) return body.error;
  } catch {
    // ignore non-JSON bodies
  }
  return fallback;
}
