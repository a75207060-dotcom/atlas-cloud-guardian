"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setError(json?.error?.message ?? "Sign up failed");
        return;
      }
      router.push("/chat");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm px-4 py-24">
      <h1 className="text-2xl font-bold">Create your free account</h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">500 free credits every day. No card required.</p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4">
        <label className="text-sm">
          Name <span className="text-[var(--color-muted)]">(optional)</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input mt-1 w-full rounded-lg px-3 py-2.5 text-sm"
            autoComplete="name"
          />
        </label>
        <label className="text-sm">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input mt-1 w-full rounded-lg px-3 py-2.5 text-sm"
            autoComplete="email"
          />
        </label>
        <label className="text-sm">
          Password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input mt-1 w-full rounded-lg px-3 py-2.5 text-sm"
            autoComplete="new-password"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary rounded-xl py-2.5 text-sm font-medium">
          {busy ? "…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-sm text-[var(--color-muted)]">
        Already have an account?{" "}
        <Link href="/login" className="text-[#9db1ff] underline">Sign in</Link>
      </p>
    </div>
  );
}
