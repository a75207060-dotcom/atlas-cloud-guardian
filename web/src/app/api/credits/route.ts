import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getWallet } from "@/lib/creditEngine";
import { nextResetUtc } from "@/lib/credits";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Sign in required" } }, { status: 401 });
  const wallet = await getWallet(user.id);
  return NextResponse.json({
    dailyGrant: wallet.dailyGrant,
    dailyUsed: wallet.dailyUsed,
    remaining: wallet.remaining,
    nextResetAt: nextResetUtc(new Date()).toISOString(),
  });
}
