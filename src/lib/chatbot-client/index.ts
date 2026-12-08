"use client";

/**
 * Browser client for the Python chatbot server.
 *
 * 1. Fetch a short-lived identity token from our own GET /api/chat/token (the NextAuth
 *    cookie goes along, so the token says who the user is).
 * 2. Call the chatbot server directly with `Authorization: Bearer <token>`.
 * The browser never sends a user id; the chatbot reads identity only from the token.
 */

export type ChatSource = { kind: "product" | "order" | "policy" | "web"; ref: string; title: string; url?: string };

export type ChatEvent =
  | { type: "meta"; conversation_id: string }
  | { type: "status"; text: string }
  | { type: "text"; text: string }
  | { type: "sources"; sources: ChatSource[] }
  | { type: "done"; conversation_id: string; turns_left: number }
  | { type: "error"; message: string };

export type StoredMessage = { role: "user" | "assistant"; text: string; sources?: ChatSource[] };

type CachedToken = { token: string; expiresAt: number; role: string; baseUrl: string };
let cached: CachedToken | null = null;
let inflight: Promise<CachedToken> | null = null;

export class ChatbotError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function fetchToken(): Promise<CachedToken> {
  const res = await fetch("/api/chat/token", { cache: "no-store", credentials: "same-origin" });
  if (!res.ok) throw new ChatbotError("Chat is unavailable right now.", res.status);
  const data = await res.json();
  return {
    token: data.token,
    role: data.role,
    baseUrl: String(data.chatbot_url || "").replace(/\/$/, ""),
    expiresAt: Date.now() + (Number(data.expires_in) - 30) * 1000,
  };
}

export async function getChatToken(force = false): Promise<CachedToken> {
  if (!force && cached && cached.expiresAt > Date.now()) return cached;
  if (!inflight) {
    inflight = fetchToken()
      .then((t) => (cached = t))
      .finally(() => (inflight = null));
  }
  return inflight;
}

/** Forget the token, e.g. after sign-in or sign-out. */
export function resetChatToken() {
  cached = null;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const detail = body?.detail ?? body?.error;
    if (typeof detail === "string") return detail;
  } catch {
    /* not JSON */
  }
  return res.status === 429 ? "Too many messages, please wait a moment." : "Something went wrong.";
}

/** JSON request to the chatbot server, retrying once with a fresh token on 401. */
export async function chatbotFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await getChatToken(attempt > 0);
    const res = await fetch(`${t.baseUrl}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init.headers || {}), Authorization: `Bearer ${t.token}` },
    });
    if (res.status === 401 && attempt === 0) continue;
    if (!res.ok) throw new ChatbotError(await errorMessage(res), res.status);
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
  throw new ChatbotError("Not signed in to chat.", 401);
}

/** Send one message and receive the reply as a stream of events. */
export async function streamChat(
  message: string,
  conversationId: string | null,
  onEvent: (e: ChatEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await getChatToken(attempt > 0);
    res = await fetch(`${t.baseUrl}/v1/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t.token}` },
      body: JSON.stringify({ message, conversation_id: conversationId }),
      signal,
    });
    if (res.status !== 401) break;
  }
  if (!res || !res.ok || !res.body) {
    throw new ChatbotError(res ? await errorMessage(res) : "Chat is unavailable.", res?.status ?? 0);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      for (const line of frame.split("\n")) {
        if (line.startsWith("data: ")) {
          try {
            onEvent(JSON.parse(line.slice(6)) as ChatEvent);
          } catch {
            /* ignore a malformed frame */
          }
        }
      }
    }
  }
}
