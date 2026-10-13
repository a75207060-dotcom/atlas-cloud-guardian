"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Markdown } from "@/components/Markdown";

export type ChatModel = {
  slug: string;
  displayName: string;
  providerSlug: string;
  category: string;
  reasoning: boolean;
  available: boolean;
  creditPer1kIn: number;
  creditPer1kOut: number;
};

type Labels = Record<string, string>;

type ChatMessage = { id: string; role: "user" | "assistant"; content: string; done?: boolean };

type ErrorState =
  | { kind: "credits"; estimated: number; remaining: number }
  | { kind: "unavailable" }
  | { kind: "generic"; code: string; message: string }
  | null;

type CreditState = { dailyGrant: number; dailyUsed: number; remaining: number; nextResetAt: string };

function estCost(model: ChatModel, text: string): number {
  let ascii = 0;
  let nonAscii = 0;
  for (const ch of text) {
    if (ch.charCodeAt(0) < 128) ascii++;
    else nonAscii++;
  }
  const tokensIn = Math.ceil(ascii / 4 + nonAscii / 2.5) + 120;
  return Math.max(1, Math.ceil((tokensIn / 1000) * model.creditPer1kIn + (1024 / 1000) * model.creditPer1kOut));
}

function formatReset(msLeft: number): string {
  const totalMin = Math.max(0, Math.floor(msLeft / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function ChatWorkspace({
  labels,
  models,
  userName,
}: {
  labels: Labels;
  models: ChatModel[];
  userName: string;
}) {
  const available = useMemo(() => models.filter((m) => m.available), [models]);
  const [selectedSlug, setSelectedSlug] = useState(available[0]?.slug ?? models[0]?.slug ?? "");
  const [reasoning, setReasoning] = useState("medium");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<ErrorState>(null);
  const [credits, setCredits] = useState<CreditState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const idRef = useRef(0);
  const nextId = (prefix: string) => `${prefix}-${++idRef.current}`;

  const selected = models.find((m) => m.slug === selectedSlug) ?? null;

  const refreshCredits = useCallback(async () => {
    const res = await fetch("/api/credits");
    if (res.ok) setCredits(await res.json());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/credits");
      if (!cancelled && res.ok) setCredits(await res.json());
    })();
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || streaming || !selected) return;
    setError(null);
    setInput("");
    setStreaming(true);
    const assistantId = nextId("a");
    const userMsgId = nextId("u");
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: text },
      { id: assistantId, role: "assistant", content: "" },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conversationId,
          modelSlug: selected.slug,
          message: text,
          reasoning: selected.reasoning ? reasoning : undefined,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null);
        const err = json?.error;
        if (res.status === 402) {
          setError({ kind: "credits", estimated: err?.estimated ?? 0, remaining: err?.remaining ?? 0 });
        } else if (res.status === 501) {
          setError({ kind: "unavailable" });
        } else {
          setError({ kind: "generic", code: err?.code ?? "ERROR", message: err?.message ?? `HTTP ${res.status}` });
        }
        // the request never reached the stream: the optimistic messages were
        // not persisted, so remove both
        setMessages((prev) => prev.filter((m) => m.id !== assistantId && m.id !== userMsgId));
        await refreshCredits();
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(line.slice(5).trim());
          } catch {
            continue;
          }
          if (evt.t === "meta" && typeof evt.conversationId === "string") {
            setConversationId(evt.conversationId);
          } else if (evt.t === "delta" && typeof evt.v === "string") {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + evt.v } : m))
            );
          } else if (evt.t === "done") {
            if (typeof evt.remaining === "number" && credits) {
              setCredits({ ...credits, remaining: evt.remaining, dailyUsed: credits.dailyGrant - evt.remaining });
            }
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, done: true } : m)));
          } else if (evt.t === "error") {
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            setError({ kind: "generic", code: String(evt.code), message: String(evt.message) });
            await refreshCredits();
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        setError({ kind: "generic", code: "NETWORK", message: String(err) });
      } else {
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, done: true } : m)));
        await refreshCredits();
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  const resetMs = credits ? new Date(credits.nextResetAt).getTime() - now : 0;
  const estimate = selected ? estCost(selected, input) : null;

  return (
    <div className="mx-auto flex h-[calc(100vh-8.5rem)] w-full max-w-5xl flex-col gap-3 px-4 py-4">
      {/* header row: model picker + reasoning + credit meter */}
      <div className="glass flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-[var(--color-muted)]">{labels.modelPicker}</span>
          <select
            value={selectedSlug}
            onChange={(e) => {
              setSelectedSlug(e.target.value);
              setError(null);
            }}
            className="input rounded-lg px-2.5 py-1.5 text-sm"
          >
            {models.map((m) => (
              <option key={m.slug} value={m.slug} disabled={!m.available}>
                {m.displayName}
                {!m.available && ` — ${labels.modelUnavailable}`}
              </option>
            ))}
          </select>
        </label>
        {selected?.reasoning && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-[var(--color-muted)]">{labels.reasoningLevel}</span>
            <select
              value={reasoning}
              onChange={(e) => setReasoning(e.target.value)}
              className="input rounded-lg px-2 py-1.5 text-sm"
            >
              {["low", "medium", "high"].map((lvl) => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
          </label>
        )}
        <div className="ms-auto text-end text-xs">
          {credits && (
            <>
              <div className="font-medium">
                {labels.freeCredits}: {credits.remaining} / {credits.dailyGrant} {labels.remaining}
              </div>
              <div className="text-[var(--color-muted)]">
                {labels.resetsIn} {formatReset(resetMs)}
              </div>
              <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={credits.dailyGrant} aria-valuenow={credits.remaining}>
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#6d7ff3] to-[#8a6cf0]"
                  style={{ width: `${Math.min(100, (credits.remaining / credits.dailyGrant) * 100)}%` }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* messages */}
      <div className="glass flex flex-1 flex-col overflow-y-auto rounded-2xl px-4 py-4">
        {messages.length === 0 ? (
          <div className="m-auto max-w-md text-center text-sm text-[var(--color-muted)]">
            <p className="mb-1 font-medium text-[var(--color-ink)]">{userName}</p>
            <p>{labels.empty}</p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="mb-4 max-w-[85%] self-start rounded-2xl px-4 py-3 text-sm leading-relaxed"
              style={
                m.role === "user"
                  ? { background: "var(--color-accent-soft)", border: "1px solid var(--color-border)" }
                  : { background: "rgba(8,11,24,0.6)", border: "1px solid var(--color-border)" }
              }
            >
              <div className="mb-1 text-[11px] font-medium text-[var(--color-muted)]">
                {m.role === "user" ? labels.you : labels.assistant}
              </div>
              {m.role === "assistant" && !m.content && streaming && !m.done ? (
                <span className="inline-block h-4 w-2 animate-pulse rounded-sm bg-[var(--color-accent)]" aria-label="streaming" />
              ) : (
                <div className="chat-md whitespace-pre-wrap"><Markdown text={m.content} /></div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* error states */}
      {error?.kind === "credits" && (
        <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <p className="font-medium">{labels.creditsLow}</p>
          <p className="mt-1">
            {labels.needed}: ~{error.estimated} · {labels.have}: {error.remaining} · {labels.waitOrUpgrade}
          </p>
        </div>
      )}
      {error?.kind === "unavailable" && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {labels.modelUnavailable}
        </div>
      )}
      {error?.kind === "generic" && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <p className="font-medium">{labels.errorTitle}</p>
          <p className="mt-1 break-all font-mono text-xs opacity-80">{error.code}: {error.message}</p>
        </div>
      )}

      {/* composer */}
      <form
        className="glass flex items-end gap-2 rounded-2xl p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={Math.min(4, Math.max(1, input.split("\n").length))}
          placeholder={labels.placeholder}
          className="input flex-1 resize-none rounded-xl px-3.5 py-2.5 text-sm"
          aria-label={labels.placeholder}
        />
        <div className="flex flex-col items-end gap-1">
          {estimate != null && (
            <span className="text-[11px] text-[var(--color-muted)]">
              {labels.costEstimate}: ~{estimate}
            </span>
          )}
          {streaming ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="btn-ghost rounded-xl px-4 py-2.5 text-sm">
              {labels.stop}
            </button>
          ) : (
            <button type="submit" disabled={!input.trim() || !selected} className="btn-primary rounded-xl px-4 py-2.5 text-sm font-medium">
              {labels.send}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
