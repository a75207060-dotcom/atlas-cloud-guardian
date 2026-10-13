"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n";

export function LocaleToggle({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchLocale(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
    startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label="Language / زبان"
      className="flex overflow-hidden rounded-lg border border-[var(--color-border)] text-xs"
    >
      <button
        type="button"
        disabled={pending}
        onClick={() => switchLocale("en")}
        aria-pressed={locale === "en"}
        className={`px-2.5 py-1.5 ${locale === "en" ? "bg-[var(--color-accent-soft)] text-[var(--color-ink)]" : "text-[var(--color-muted)] hover:text-[var(--color-ink)]"}`}
      >
        EN
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => switchLocale("fa")}
        aria-pressed={locale === "fa"}
        className={`px-2.5 py-1.5 ${locale === "fa" ? "bg-[var(--color-accent-soft)] text-[var(--color-ink)]" : "text-[var(--color-muted)] hover:text-[var(--color-ink)]"}`}
      >
        فا
      </button>
    </div>
  );
}
