import Link from "next/link";
import { listModels } from "@/lib/catalog";
import { getLocale, tr } from "@/lib/i18nServer";
import { DAILY_FREE_CREDITS } from "@/lib/credits";

export default async function Home() {
  const locale = await getLocale();
  const models = await listModels();
  const featured = models.filter((m) => m.featured).slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Persian Agent",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    description: "One platform for every AI workload: cloud AI, open-weight models and autonomous agents.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: `${DAILY_FREE_CREDITS} free daily credits` },
  };

  const pillars = [
    { icon: "◆", title: locale === "fa" ? "مدل‌ها" : "Models", text: locale === "fa" ? "رجیستری مرکزی، چند ارائه‌دهنده، قابلیت‌محور" : "Central registry, multi-provider, capability-driven" },
    { icon: "⬡", title: locale === "fa" ? "گفت‌وگو" : "Chat", text: locale === "fa" ? "استریم، انتخاب مدل، سطح استدلال، متریک مصرف" : "Streaming, model switching, reasoning levels, metered usage" },
    { icon: "▲", title: locale === "fa" ? "اعتبار شفاف" : "Transparent credits", text: locale === "fa" ? "رزرو، تسویه، بازپرداخت — هر روز بازنشانی" : "Reserve, settle, refund — reset every day" },
    { icon: "⬢", title: locale === "fa" ? "ایجنت‌ها" : "Agents", text: locale === "fa" ? "به‌زودی: ساخت ایجنت، اتوماسیون، RAG" : "Coming soon: agent builder, automation, RAG" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="flex flex-col items-center py-24 text-center">
        <span className="badge mb-6 rounded-full px-3 py-1 text-xs">
          {locale === "fa" ? `${DAILY_FREE_CREDITS} اعتبار رایگان در روز` : `${DAILY_FREE_CREDITS} free credits every day`}
        </span>
        <h1 className="max-w-3xl bg-gradient-to-b from-white to-[#8f9bd8] bg-clip-text text-4xl font-bold leading-tight text-transparent sm:text-6xl">
          {tr(locale, "tagline")}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-[var(--color-muted)]">{tr(locale, "heroSub")}</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary rounded-xl px-6 py-3 font-medium">{tr(locale, "ctaStart")}</Link>
          <Link href="/models" className="btn-ghost rounded-xl px-6 py-3 font-medium">{tr(locale, "ctaModels")}</Link>
        </div>
      </section>

      <section className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((p) => (
          <div key={p.title} className="glass rounded-2xl p-5">
            <span aria-hidden className="text-xl text-[var(--color-accent)]">{p.icon}</span>
            <h2 className="mt-3 font-semibold">{p.title}</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">{p.text}</p>
          </div>
        ))}
      </section>

      {featured.length > 0 && (
        <section className="pb-20">
          <h2 className="mb-5 text-xl font-semibold">{tr(locale, "modelsTitle")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((m) => (
              <Link
                key={m.slug}
                href={`/models/${m.slug}`}
                className="glass rounded-2xl p-5 transition-colors hover:border-[var(--color-accent)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{m.displayName}</h3>
                  <span className={`badge rounded-full px-2 py-0.5 text-[11px] ${m.available ? "" : "opacity-60"}`}>
                    {m.available ? tr(locale, "available") : tr(locale, "unavailable")}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-[var(--color-muted)]">{m.description}</p>
                <p className="mt-3 font-mono text-xs text-[var(--color-muted)]">{m.providerSlug} · {m.category}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
