// §88 critical financial test: two simultaneous requests must never be able to
// spend the same credits. Runs against a disposable SQLite database.
process.env.DATABASE_URL = "file:./prisma/test.db";

import { execSync } from "node:child_process";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { rmSync } from "node:fs";

beforeAll(() => {
  // DATABASE_URL is relative to the schema directory (prisma/), so the file
  // lands at prisma/prisma/test.db at runtime.
  rmSync("prisma/prisma", { force: true, recursive: true });
  execSync("node_modules/.bin/prisma db push --skip-generate", {
    env: { ...process.env },
    stdio: "ignore",
  });
});

afterAll(() => {
  rmSync("prisma/prisma", { force: true, recursive: true });
});

describe("credit engine concurrency (integration)", () => {
  it("rejects the second concurrent reservation when the balance cannot cover both", async () => {
    const { prisma } = await import("../src/lib/db");
    const { reserveCredits, refundReservation, getWallet } = await import("../src/lib/creditEngine");

    const user = await prisma.user.create({
      data: { email: "concurrence@test.local", passwordHash: "x:y", wallet: { create: {} } },
    });
    try {
      const bigModel = { creditPer1kIn: 1.5, creditPer1kOut: 6 };
      const results = await Promise.allSettled([
        reserveCredits(user.id, bigModel, 1000, 65000), // ~392 credits
        reserveCredits(user.id, bigModel, 1000, 65000), // ~392 credits
      ]);
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const wallet = await getWallet(user.id);
      expect(wallet.remaining).toBeLessThan(500);
      expect(wallet.remaining).toBeGreaterThanOrEqual(0);

      // refunding releases the reservation cleanly
      await refundReservation(user.id, (fulfilled[0] as PromiseFulfilledResult<number>).value);
      const after = await getWallet(user.id);
      expect(after.remaining).toBe(500);
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  });

  it("full cycle: reserve → settle below estimate refunds the difference", async () => {
    const { prisma } = await import("../src/lib/db");
    const { reserveCredits, settleCredits } = await import("../src/lib/creditEngine");

    const user = await prisma.user.create({
      data: { email: "settle@test.local", passwordHash: "x:y", wallet: { create: {} } },
    });
    try {
      const model = { creditPer1kIn: 1.5, creditPer1kOut: 6 };
      const reserved = await reserveCredits(user.id, model, 1000, 2000); // est 14
      expect(reserved).toBe(14);
      const { charged, remainingAfter } = await settleCredits(user.id, model, reserved, 1000, 500); // actual 4.5
      expect(charged).toBeCloseTo(4.5);
      expect(remainingAfter).toBe(500 - 4.5);
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  });
});
