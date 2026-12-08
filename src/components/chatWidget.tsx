"use client";

/**
 * ChatWidget: the floating Deligo assistant.
 *
 * UI only. Everything else (the AI, tools, policy search, order lookups, permissions and
 * conversation history) lives in the Python chatbot server, which this component calls
 * directly with a short-lived token from /api/chat/token.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Bot, Loader2, MessageCircle, RotateCcw, Send, ThumbsDown, ThumbsUp, X } from "lucide-react";
import {
  type ChatSource,
  type StoredMessage,
  ChatbotError,
  chatbotFetch,
  resetChatToken,
  streamChat,
} from "@/lib/chatbot-client";
import { renderChatMarkdown } from "@/components/chat/markdown";

type UiMessage = StoredMessage & { pending?: boolean; rating?: "up" | "down" };

const GREETING: UiMessage = {
  role: "assistant",
  text: "Hi! I'm the Deligo assistant. Ask me about products, your orders, returns, delivery or payments.",
};

function sourceHref(s: ChatSource): string | undefined {
  if (s.url) return s.url;
  if (s.kind === "order") return "/orders";
  return undefined;
}

export default function ChatWidget({ title = "Deligo Assistant" }: { title?: string }) {
  const { data: session, status } = useSession();
  const userKey = (session?.user as { id?: string } | undefined)?.id ?? "guest";
  const storageKey = `deligo_chat_conversation:${userKey}`;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([GREETING]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // A new identity (sign in / sign out) needs a new token and its own conversation.
  useEffect(() => {
    if (status === "loading") return;
    resetChatToken();
    setMessages([GREETING]);
    setFull(false);
    const saved = typeof window !== "undefined" ? localStorage.getItem(storageKey) : null;
    setConversationId(saved);
  }, [status, storageKey]);

  // Restore the saved conversation the first time the panel opens.
  useEffect(() => {
    if (!open || !conversationId || messages.length > 1) return;
    chatbotFetch<{ messages: StoredMessage[]; turns_left: number }>(`/v1/conversations/${conversationId}`)
      .then((c) => {
        if (c.messages.length) setMessages([GREETING, ...c.messages]);
        setFull(c.turns_left <= 0);
      })
      .catch(() => {
        localStorage.removeItem(storageKey);
        setConversationId(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversationId]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, statusText]);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    localStorage.removeItem(storageKey);
    setConversationId(null);
    setMessages([GREETING]);
    setFull(false);
    setStatusText(null);
  }, [storageKey]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || busy || full) return;
    setInput("");
    setBusy(true);
    setStatusText("Thinking");
    setMessages((m) => [...m, { role: "user", text }, { role: "assistant", text: "", pending: true }]);

    const updateLast = (fn: (m: UiMessage) => UiMessage) =>
      setMessages((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamChat(
        text,
        conversationId,
        (e) => {
          switch (e.type) {
            case "meta":
              setConversationId(e.conversation_id);
              localStorage.setItem(storageKey, e.conversation_id);
              break;
            case "status":
              setStatusText(e.text);
              break;
            case "text":
              setStatusText(null);
              updateLast((m) => ({ ...m, text: m.text + e.text }));
              break;
            case "sources":
              updateLast((m) => ({ ...m, sources: e.sources }));
              break;
            case "done":
              setFull(e.turns_left <= 0);
              break;
            case "error":
              updateLast((m) => ({ ...m, text: m.text || e.message }));
              break;
          }
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg = err instanceof ChatbotError ? err.message : "Couldn't reach the assistant. Please try again.";
      if (err instanceof ChatbotError && err.status === 409) setFull(true);
      if (err instanceof ChatbotError && err.status === 404) {
        localStorage.removeItem(storageKey);
        setConversationId(null);
      }
      updateLast((m) => ({ ...m, text: m.text || msg }));
    } finally {
      updateLast((m) => ({ ...m, pending: false }));
      setStatusText(null);
      setBusy(false);
    }
  }, [input, busy, full, conversationId, storageKey]);

  const rate = useCallback(
    async (index: number, rating: "up" | "down") => {
      if (!conversationId) return;
      // Index in the server's list: our list has the greeting first.
      const serverIndex = index - 1;
      setMessages((all) => all.map((m, i) => (i === index ? { ...m, rating } : m)));
      chatbotFetch(`/v1/conversations/${conversationId}/feedback`, {
        method: "POST",
        body: JSON.stringify({ message_index: serverIndex, rating }),
      }).catch(() => undefined);
    },
    [conversationId],
  );

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-300"
          aria-label="Open chat assistant"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div
          className="fixed bottom-5 right-5 z-50 flex h-[min(600px,calc(100vh-2.5rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
          role="dialog"
          aria-label={title}
        >
          <div className="flex items-center justify-between bg-blue-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <span className="font-semibold">{title}</span>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={newChat} className="rounded p-1.5 hover:bg-blue-700" aria-label="New chat" title="New chat">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button onClick={() => setOpen(false)} className="rounded p-1.5 hover:bg-blue-700" aria-label="Close chat">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-3 py-4">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-blue-600 px-3 py-2 text-sm text-white"
                      : "max-w-[90%] rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800"
                  }
                >
                  {m.role === "assistant" ? renderChatMarkdown(m.text) : m.text}
                  {m.pending && !m.text && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}

                  {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-gray-100 pt-2">
                      {m.sources.slice(0, 6).map((s, j) => {
                        const href = sourceHref(s);
                        const chip = "rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600";
                        return href ? (
                          <a
                            key={j}
                            href={href}
                            target={s.kind === "web" ? "_blank" : undefined}
                            rel="noopener noreferrer"
                            className={`${chip} hover:bg-gray-200`}
                          >
                            {s.title}
                          </a>
                        ) : (
                          <span key={j} className={chip}>
                            {s.title}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {m.role === "assistant" && i > 0 && !m.pending && conversationId && (
                    <div className="mt-1 flex justify-end gap-1 text-gray-400">
                      <button onClick={() => rate(i, "up")} aria-label="Helpful" className={m.rating === "up" ? "text-green-600" : "hover:text-gray-600"}>
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => rate(i, "down")} aria-label="Not helpful" className={m.rating === "down" ? "text-red-600" : "hover:text-gray-600"}>
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {statusText && (
              <div className="flex items-center gap-2 px-1 text-xs text-gray-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {statusText}...
              </div>
            )}
          </div>

          {full ? (
            <div className="border-t border-gray-200 p-3 text-center text-sm text-gray-600">
              This chat is full.{" "}
              <button onClick={newChat} className="font-medium text-blue-600 hover:underline">
                Start a new chat
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex items-end gap-2 border-t border-gray-200 bg-white p-3"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder="Ask about products, orders, returns..."
                className="max-h-28 flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                disabled={busy}
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white disabled:opacity-40"
                aria-label="Send"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
