import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { tr } from "@/lib/i18nServer";
import { LocaleToggle } from "@/components/LocaleToggle";
import { LogoutButton } from "@/components/LogoutButton";
import type { Locale } from "@/lib/i18n";

export async function SiteHeader({ locale }: { locale: Locale }) {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-40 glass border-b border-[var(--color-border)]">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span aria-hidden className="inline-block h-6 w-6 rounded-lg bg-gradient-to-br from-[#6d7ff3] to-[#8a6cf0]" />
          {tr(locale, "brand")}
        </Link>
        <nav className="ms-4 hidden items-center gap-4 text-sm text-[var(--color-muted)] sm:flex">
          <Link href="/models" className="hover:text-[var(--color-ink)]">{tr(locale, "navModels")}</Link>
          <Link href="/pricing" className="hover:text-[var(--color-ink)]">{tr(locale, "navPricing")}</Link>
          <Link href="/chat" className="hover:text-[var(--color-ink)]">{tr(locale, "navChat")}</Link>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <LocaleToggle locale={locale} />
          {user ? (
            <LogoutButton label={tr(locale, "navLogout")} />
          ) : (
            <>
              <Link href="/login" className="btn-ghost rounded-lg px-3 py-1.5 text-sm">{tr(locale, "navLogin")}</Link>
              <Link href="/signup" className="btn-primary rounded-lg px-3 py-1.5 text-sm">{tr(locale, "navSignup")}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
