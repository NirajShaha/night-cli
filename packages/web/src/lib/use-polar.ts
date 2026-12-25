"use client";

import { useState } from "react";
import { toast } from "sonner";
import { readError, type useApiClient } from "@/lib/api";

type ApiClient = ReturnType<typeof useApiClient>;
export type PolarAction = "checkout" | "portal";

/** Opens Polar checkout or the customer portal, with toast on failure. */
export function usePolarRedirect(api: ApiClient) {
  const [busy, setBusy] = useState<PolarAction | null>(null);

  async function go(kind: PolarAction) {
    setBusy(kind);
    try {
      const res =
        kind === "checkout"
          ? await api.billing.checkout.$post()
          : await api.billing.portal.$post();
      if (!res.ok) {
        throw new Error(
          await readError(
            res,
            kind === "checkout"
              ? "Could not start checkout."
              : "Could not open the billing portal.",
          ),
        );
      }
      const { url } = (await res.json()) as { url: string };
      window.location.href = url;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      setBusy(null);
    }
  }

  return { busy, go };
}
