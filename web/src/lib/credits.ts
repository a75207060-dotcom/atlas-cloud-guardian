// Credit engine — unified internal credit units (1 credit = 1 internal usage unit).
// Daily free credits reset at 00:00 UTC. Pure calculation helpers live here;
// reserve/settle/refund use serialized database transactions to prevent
// concurrent overspend (two simultaneous requests can never spend the same credits).

export const DAILY_FREE_CREDITS = 500;

export function dayKeyUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function needsReset(lastResetAt: Date, now: Date): boolean {
  return dayKeyUtc(lastResetAt) !== dayKeyUtc(now);
}

export function nextResetUtc(now: Date): Date {
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0,
      0,
      0,
      0
    )
  );
  return next;
}

export type CreditCostInput = {
  creditPer1kIn: number;
  creditPer1kOut: number;
};

/** Estimated credit cost for an approximate token count. */
export function estimateCost(model: CreditCostInput, tokensIn: number, tokensOut: number): number {
  return Math.max(
    1,
    Math.ceil((tokensIn / 1000) * model.creditPer1kIn + (tokensOut / 1000) * model.creditPer1kOut)
  );
}

/** Actual credit cost from real provider usage numbers. */
export function actualCost(model: CreditCostInput, tokensIn: number, tokensOut: number): number {
  return Math.max(
    0,
    (tokensIn / 1000) * model.creditPer1kIn + (tokensOut / 1000) * model.creditPer1kOut
  );
}

/** Rough token estimate from character count (ASCII ~4 chars/token, Persian ~2.5). */
export function approxTokens(text: string): number {
  let ascii = 0;
  let nonAscii = 0;
  for (const ch of text) {
    if (ch.charCodeAt(0) < 128) ascii++;
    else nonAscii++;
  }
  return Math.ceil(ascii / 4 + nonAscii / 2.5);
}
