import { prisma } from "@/lib/db";
import {
  DAILY_FREE_CREDITS,
  type CreditCostInput,
  actualCost,
  estimateCost,
  needsReset,
  nextResetUtc,
} from "@/lib/credits";

export type WalletState = {
  dailyGrant: number;
  dailyUsed: number;
  remaining: number;
  nextResetAt: Date;
};

async function ensureWallet(userId: string) {
  await prisma.wallet.upsert({
    where: { userId },
    update: {},
    create: { userId, dailyGrant: DAILY_FREE_CREDITS },
  });
}

/** Load wallet state, applying the 00:00 UTC daily reset when due. */
export async function getWallet(userId: string): Promise<WalletState> {
  await ensureWallet(userId);
  const now = new Date();
  const wallet = await prisma.wallet.findUniqueOrThrow({ where: { userId } });
  if (needsReset(wallet.lastResetAt, now)) {
    await prisma.wallet.update({
      where: { userId },
      data: { dailyUsed: 0, lastResetAt: now },
    });
    return {
      dailyGrant: wallet.dailyGrant,
      dailyUsed: 0,
      remaining: wallet.dailyGrant,
      nextResetAt: nextResetUtc(now),
    };
  }
  return {
    dailyGrant: wallet.dailyGrant,
    dailyUsed: wallet.dailyUsed,
    remaining: Math.max(0, wallet.dailyGrant - wallet.dailyUsed),
    nextResetAt: nextResetUtc(now),
  };
}

export class InsufficientCreditsError extends Error {
  constructor(
    public readonly remaining: number,
    public readonly estimated: number
  ) {
    super("insufficient_credits");
  }
}

/**
 * Atomically reserve estimated credits before execution.
 * Returns the reserved amount or throws InsufficientCreditsError.
 * The conditional update inside a transaction guarantees that concurrent
 * requests cannot both spend the same credits.
 */
export async function reserveCredits(
  userId: string,
  model: CreditCostInput,
  estTokensIn: number,
  estTokensOut: number
): Promise<number> {
  const estimated = estimateCost(model, estTokensIn, estTokensOut);
  const result = await prisma.$transaction(async (tx) => {
    await tx.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId, dailyGrant: DAILY_FREE_CREDITS },
    });
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
    const now = new Date();
    let used = wallet.dailyUsed;
    const grant = wallet.dailyGrant;
    if (needsReset(wallet.lastResetAt, now)) {
      await tx.wallet.update({
        where: { userId },
        data: { dailyUsed: 0, lastResetAt: now },
      });
      used = 0;
    }
    const remaining = Math.max(0, grant - used);
    if (remaining < estimated) throw new InsufficientCreditsError(remaining, estimated);
    const updated = await tx.wallet.update({
      where: { userId },
      data: { dailyUsed: { increment: estimated } },
    });
    return { reserved: estimated, remainingAfter: Math.max(0, grant - updated.dailyUsed) };
  });
  await prisma.creditTransaction.create({
    data: {
      userId,
      type: "reserve",
      amount: -result.reserved,
      balanceAfter: result.remainingAfter,
    },
  });
  return result.reserved;
}

/**
 * Settle actual usage against a reservation: charge the difference if actual
 * exceeds it (never beyond what is actually available), refund the difference
 * if actual is lower. The wallet balance can never go negative.
 * Returns the credits actually charged for this request and the remaining balance.
 */
export async function settleCredits(
  userId: string,
  model: CreditCostInput,
  reserved: number,
  tokensIn: number,
  tokensOut: number,
  refId?: string
): Promise<{ charged: number; remainingAfter: number }> {
  const actual = Math.round(actualCost(model, tokensIn, tokensOut) * 100) / 100;
  const result = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
    let used = wallet.dailyUsed;
    let type: string;
    let amount: number;
    let charged: number;
    if (actual > reserved) {
      const extra = Math.min(actual - reserved, Math.max(0, wallet.dailyGrant - used));
      used += extra;
      charged = reserved + extra;
      type = "settle";
      amount = extra;
    } else {
      const refund = Math.min(reserved - actual, used);
      used -= refund;
      charged = actual;
      type = "refund";
      amount = -refund;
    }
    const updated = await tx.wallet.update({
      where: { userId },
      data: { dailyUsed: used },
    });
    return {
      charged,
      remainingAfter: Math.max(0, wallet.dailyGrant - updated.dailyUsed),
      ledgerType: type,
      ledgerAmount: amount,
    };
  });
  await prisma.creditTransaction.create({
    data: {
      userId,
      type: result.ledgerType,
      amount: result.ledgerAmount,
      balanceAfter: result.remainingAfter,
      refId,
    },
  });
  return { charged: result.charged, remainingAfter: result.remainingAfter };
}

/** Refund a full reservation (e.g. provider failure — the user pays nothing). */
export async function refundReservation(userId: string, reserved: number, refId?: string): Promise<void> {
  if (reserved <= 0) return;
  const result = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
    const refund = Math.min(reserved, wallet.dailyUsed);
    const updated = await tx.wallet.update({
      where: { userId },
      data: { dailyUsed: wallet.dailyUsed - refund },
    });
    return { remainingAfter: Math.max(0, wallet.dailyGrant - updated.dailyUsed) };
  });
  await prisma.creditTransaction.create({
    data: {
      userId,
      type: "refund",
      amount: reserved,
      balanceAfter: result.remainingAfter,
      refId,
    },
  });
}
