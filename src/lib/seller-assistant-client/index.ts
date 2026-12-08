"use client";

/**
 * Browser client for the seller assistant service (Python, port 8006).
 *
 * 1. Fetch a short-lived token from our own GET /api/seller-assistant/token (the NextAuth
 *    cookie goes along, so the token says which seller is calling).
 * 2. Call the service directly with `Authorization: Bearer <token>`.
 */

export type AssistantWarning = { code: string; message: string; hard: boolean };

export type Comparable = {
  productId: string;
  name: string;
  price: number;
  discount: number;
  effectivePrice: number;
  similarity: number;
  orders: number;
};

export type Band = { low: number; median: number; high: number };

export type Confidence = {
  score: number;
  level: "high" | "medium" | "low";
  reasons: string[];
};

export type ListingDraft = {
  suggestionId: string;
  status: "ok" | "needs_review";
  listing: {
    title: string;
    categoryId: string | null;
    categoryName: string | null;
    categorySource: "seller" | "model" | "none";
    description: string;
    keywords: string[];
  };
  price: {
    recommended: number | null;
    currency: "INR";
    positioning: "budget" | "value" | "mid" | "premium" | null;
    reason: string;
    explanation: string;
    basis: "comparables" | "category" | "none";
    band: Band | null;
    costFloor: number | null;
    comparables: Comparable[];
    comparableCount: number;
  };
  confidence: Confidence;
  warnings: AssistantWarning[];
  fixes: string[];
  autofillPrice: boolean;
};

export type PriceCheck = {
  price: number;
  position: "below_band" | "in_band" | "above_band" | "unknown";
  percentile: number | null;
  marginPercent: number | null;
  band: Band | null;
  costFloor: number | null;
  basis: "comparables" | "category" | "none";
  comparables: Comparable[];
  comparableCount: number;
  warnings: AssistantWarning[];
  confidence: Confidence;
};

type CachedToken = { token: string; expiresAt: number; baseUrl: string };
let cached: CachedToken | null = null;
let inflight: Promise<CachedToken> | null = null;

export class SellerAssistantError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function fetchToken(): Promise<CachedToken> {
  const res = await fetch("/api/seller-assistant/token", { cache: "no-store", credentials: "same-origin" });
  if (!res.ok) throw new SellerAssistantError("The seller assistant is unavailable right now.", res.status);
  const data = await res.json();
  return {
    token: data.token,
    baseUrl: String(data.service_url || "").replace(/\/$/, ""),
    expiresAt: Date.now() + (Number(data.expires_in) - 30) * 1000,
  };
}

async function getToken(force = false): Promise<CachedToken> {
  if (!force && cached && cached.expiresAt > Date.now()) return cached;
  if (!inflight) {
    inflight = fetchToken()
      .then((t) => (cached = t))
      .finally(() => (inflight = null));
  }
  return inflight;
}

async function errorMessage(res: Response): Promise<string> {
  // 503 means the service has no AI key configured yet; price checks still work without it.
  if (res.status === 503) {
    return "The AI assistant isn't available right now. You can still check your price against similar products.";
  }
  try {
    const body = await res.json();
    const detail = body?.detail ?? body?.error;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return `Please check your input: ${detail[0].msg}`;
  } catch {
    /* not JSON */
  }
  return res.status === 429 ? "Too many requests, please wait a moment." : "Something went wrong.";
}

/** JSON request to the service, retrying once with a fresh token on 401. */
async function call<T>(path: string, body: unknown): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await getToken(attempt > 0);
    const res = await fetch(`${t.baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t.token}` },
      body: JSON.stringify(body),
    });
    if (res.status === 401 && attempt === 0) continue;
    if (!res.ok) throw new SellerAssistantError(await errorMessage(res), res.status);
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
  throw new SellerAssistantError("Not signed in.", 401);
}

export function draftListing(input: {
  name: string;
  categoryId?: string | null;
  features?: string | null;
  costPrice?: number | null;
}): Promise<ListingDraft> {
  return call<ListingDraft>("/v1/listings/draft", input);
}

export function checkPrice(input: {
  name: string;
  categoryId: string;
  price: number;
  costPrice?: number | null;
  excludeProductId?: string | null;
}): Promise<PriceCheck> {
  return call<PriceCheck>("/v1/pricing/check", input);
}

export function sendFeedback(
  suggestionId: string,
  input: {
    finalPrice: number;
    productId?: string | null;
    kept: { title?: boolean; description?: boolean; keywords?: boolean; category?: boolean; price?: boolean };
  },
): Promise<void> {
  return call<void>(`/v1/listings/${suggestionId}/feedback`, input);
}

export function askAssistant(query: string): Promise<{ answer: string }> {
  return call<{ answer: string }>("/v1/ask", { query });
}

export const formatInr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
