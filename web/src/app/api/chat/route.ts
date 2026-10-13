import { randomUUID } from "crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { approxTokens } from "@/lib/credits";
import {
  InsufficientCreditsError,
  getWallet,
  refundReservation,
  reserveCredits,
  settleCredits,
} from "@/lib/creditEngine";
import { getModel } from "@/lib/catalog";
import { getChatAdapter, type ChatEvent, type ProviderMessage } from "@/lib/providers";

export const maxDuration = 120;

const MAX_MESSAGE_CHARS = 8000;
const MAX_HISTORY = 20;
const EST_OUTPUT_TOKENS = 1024;

function sse(data: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

function errorResponse(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return Response.json(
    { error: { code, message, request_id: randomUUID(), ...extra } },
    { status }
  );
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse(401, "UNAUTHENTICATED", "Sign in required");

  let body: { conversationId?: string; modelSlug?: string; message?: string; reasoning?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON body");
  }

  const message = (body.message ?? "").trim();
  const modelSlug = body.modelSlug ?? "";
  if (!message || message.length > MAX_MESSAGE_CHARS) {
    return errorResponse(400, "BAD_REQUEST", `Message must be 1-${MAX_MESSAGE_CHARS} characters`);
  }

  const model = await getModel(modelSlug);
  if (!model || model.status !== "active") {
    return errorResponse(404, "MODEL_NOT_FOUND", "The selected model does not exist in the registry");
  }
  const adapter = getChatAdapter(model.providerSlug);
  if (!adapter) {
    // §110: never fake output when a provider credential is missing
    return errorResponse(501, "MODEL_UNAVAILABLE", "This model is configured but currently unavailable. Administrator action required.");
  }

  // conversation
  let conversationId = body.conversationId ?? null;
  if (conversationId) {
    const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation || conversation.userId !== user.id) {
      return errorResponse(404, "CONVERSATION_NOT_FOUND", "Conversation not found");
    }
  } else {
    const conversation = await prisma.conversation.create({
      data: { userId: user.id, modelSlug, title: message.slice(0, 60) },
    });
    conversationId = conversation.id;
  }

  const historyRows = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: MAX_HISTORY,
  });
  // keep chronological order, using only the most recent window
  const history = historyRows.reverse();

  const wallet = await getWallet(user.id);

  // context + estimate → reservation → execution → settlement (§21 pipeline)
  const historyText = history.map((m) => m.content).join("\n");
  const estIn = approxTokens(historyText + message) + 120;
  let reserved: number;
  try {
    reserved = await reserveCredits(user.id, model, estIn, EST_OUTPUT_TOKENS);
  } catch (e) {
    if (e instanceof InsufficientCreditsError) {
      return errorResponse(402, "INSUFFICIENT_CREDITS", "Not enough daily credits for this request", {
        remaining: wallet.remaining,
        estimated: e.estimated,
      });
    }
    throw e;
  }

  const userMessage = await prisma.message.create({
    data: { conversationId, role: "user", content: message },
  });

  const localeInstruction =
    user.locale === "fa"
      ? " Always respond in Persian (فارسی). Keep code, identifiers, and JSON keys untranslated."
      : "";
  const providerMessages: ProviderMessage[] = [
    { role: "system", content: `You are Persian Agent, a precise and helpful AI assistant.${localeInstruction}` },
    ...history.map((m) => ({ role: m.role as ProviderMessage["role"], content: m.content })),
    { role: "user", content: message },
  ];

  const requestId = randomUUID();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      let tokensIn = 0;
      let tokensOut = 0;
      let hasUsage = false;
      let providerError: { code: string; message: string } | null = null;
      const enqueue = (obj: unknown) => controller.enqueue(sse(obj));
      enqueue({ t: "meta", conversationId, userMessageId: userMessage.id, requestId });

      try {
        const events: AsyncGenerator<ChatEvent> = adapter.streamChat({
          model: model.providerModelId,
          messages: providerMessages,
          reasoning: model.reasoning ? body.reasoning || undefined : undefined,
          signal: request.signal,
        });
        for await (const event of events) {
          if (event.type === "delta") {
            full += event.text;
            enqueue({ t: "delta", v: event.text });
          } else if (event.type === "usage") {
            tokensIn += event.usage.inputTokens;
            tokensOut += event.usage.outputTokens;
            hasUsage = true;
          } else if (event.type === "provider_error") {
            providerError = { code: event.code, message: event.message };
          }
        }
      } catch (err) {
        providerError = {
          code: "PROVIDER_STREAM_ERROR",
          message: err instanceof Error ? err.message.slice(0, 300) : "Unknown provider error",
        };
      }

      try {
        if (providerError) {
          // execution failed: the reservation is refunded in full, nothing is charged
          await refundReservation(user.id, reserved, requestId);
          enqueue({ t: "error", code: providerError.code, message: providerError.message });
        } else if (!full.trim()) {
          await refundReservation(user.id, reserved, requestId);
          enqueue({ t: "error", code: "EMPTY_RESPONSE", message: "The model returned no content. Nothing was charged." });
        } else {
          if (!hasUsage) {
            tokensIn = estIn;
            tokensOut = approxTokens(full);
          }
          const settled = await settleCredits(
            user.id,
            model,
            reserved,
            tokensIn,
            tokensOut,
            requestId
          );
          await prisma.$transaction([
            prisma.message.create({
              data: {
                conversationId,
                role: "assistant",
                content: full,
                modelSlug,
                tokensIn,
                tokensOut,
                creditsCharged: settled.charged,
              },
            }),
            prisma.usageRecord.create({
              data: {
                userId: user.id,
                modelSlug,
                providerSlug: model.providerSlug,
                inputTokens: tokensIn,
                outputTokens: tokensOut,
                creditsCharged: settled.charged,
                requestId,
              },
            }),
            prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
          ]);
          enqueue({ t: "done", tokensIn, tokensOut, remaining: settled.remainingAfter, requestId });
        }
      } catch (err) {
        console.error("[chat] settlement failure", { requestId, err });
        enqueue({ t: "error", code: "SETTLEMENT_ERROR", message: "Usage accounting failed. Please contact support." });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
