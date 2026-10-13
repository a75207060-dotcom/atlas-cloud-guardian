import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { DAILY_FREE_CREDITS } from "@/lib/credits";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  let body: { email?: string; password?: string; name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Invalid JSON body" } }, { status: 400 });
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "A valid email is required" } }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Password must be at least 8 characters" } }, { status: 400 });
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: { code: "EMAIL_TAKEN", message: "An account with this email already exists" } }, { status: 409 });
  }
  const user = await prisma.user.create({
    data: {
      email,
      name: body.name?.trim() || null,
      passwordHash: hashPassword(password),
      wallet: { create: { dailyGrant: DAILY_FREE_CREDITS } },
    },
  });
  await createSession(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } });
}
