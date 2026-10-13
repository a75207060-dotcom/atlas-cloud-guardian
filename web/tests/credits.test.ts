import { describe, expect, it } from "vitest";
import {
  DAILY_FREE_CREDITS,
  actualCost,
  approxTokens,
  dayKeyUtc,
  estimateCost,
  needsReset,
  nextResetUtc,
} from "../src/lib/credits";

const model = { creditPer1kIn: 1.5, creditPer1kOut: 6 };

describe("daily reset (00:00 UTC)", () => {
  it("flags a reset when the last reset was on a previous UTC day", () => {
    const last = new Date("2026-10-12T23:59:00Z");
    const now = new Date("2026-10-13T00:01:00Z");
    expect(needsReset(last, now)).toBe(true);
  });

  it("does not reset within the same UTC day regardless of local time", () => {
    const last = new Date("2026-10-13T00:00:00Z");
    const now = new Date("2026-10-13T23:59:00Z");
    expect(needsReset(last, now)).toBe(false);
  });

  it("nextResetUtc is always the upcoming 00:00 UTC", () => {
    const now = new Date("2026-10-13T21:30:45Z");
    expect(nextResetUtc(now).toISOString()).toBe("2026-10-14T00:00:00.000Z");
  });

  it("dayKeyUtc is stable", () => {
    expect(dayKeyUtc(new Date("2026-10-13T21:30:45Z"))).toBe("2026-10-13");
  });
});

describe("credit cost", () => {
  it("estimates at least 1 credit", () => {
    expect(estimateCost(model, 0, 0)).toBe(1);
  });

  it("estimates from configured per-1k rates", () => {
    // 1000 in * 1.5/1k + 2000 out * 6/1k = 1.5 + 12 = 13.5 -> ceil 14
    expect(estimateCost(model, 1000, 2000)).toBe(14);
  });

  it("actual cost is exact (not ceiled) and never negative", () => {
    expect(actualCost(model, 1000, 2000)).toBeCloseTo(13.5);
    expect(actualCost(model, 0, 0)).toBe(0);
  });
});

describe("token estimation", () => {
  it("approximates ASCII text at ~4 chars/token", () => {
    expect(approxTokens("a".repeat(400))).toBe(100);
  });

  it("counts non-ASCII (Persian) at ~2.5 chars/token", () => {
    const persian = "سلام".repeat(10); // 40 chars
    expect(approxTokens(persian)).toBe(Math.ceil(40 / 2.5));
  });
});

describe("free plan constants", () => {
  it("grants 500 daily credits", () => {
    expect(DAILY_FREE_CREDITS).toBe(500);
  });
});
