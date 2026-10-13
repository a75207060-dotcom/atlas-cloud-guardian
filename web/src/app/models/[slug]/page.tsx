import { notFound } from "next/navigation";
import { getModel } from "@/lib/catalog";
import { getLocale, tr } from "@/lib/i18nServer";

export default async function ModelDetailPage({ params }: PageProps<"/models/[slug]">) {
  const { slug } = await params;
  const locale = await getLocale();
  const m = await getModel(slug);
  if (!m || m.status === "disabled") notFound();

  const rows: [string, string][] = [
    [locale === "fa" ? "ارائه‌دهنده" : "Provider", m.providerSlug],
    [locale === "fa" ? "شناسه مدل ارائه‌دهنده" : "Provider model ID", m.providerModelId],
    [locale === "fa" ? "خانواده" : "Family", m.family],
    [locale === "fa" ? "دسته" : "Category", m.category],
    [tr(locale, "context"), m.contextWindow ? m.contextWindow.toLocaleString() : "—"],
    [locale === "fa" ? "وضعیت رجیستری" : "Registry status", m.status],
    [locale === "fa" ? "تأیید قابلیت‌ها" : "Capability verification", m.verification],
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{m.displayName}</h1>
        <span className={`badge rounded-full px-3 py-1 text-xs ${m.available ? "" : "opacity-60"}`}>
          {m.available ? tr(locale, "available") : tr(locale, "unavailable")}
        </span>
      </div>
      <p className="mt-4 text-[var(--color-muted)]">{m.description}</p>

      <h2 className="mt-10 text-lg font-semibold">{tr(locale, "capabilities")}</h2>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {m.reasoning && <span className="badge rounded-full px-3 py-1">{tr(locale, "reasoning")}</span>}
        {m.toolCalling && <span className="badge rounded-full px-3 py-1">{tr(locale, "tools")}</span>}
        {m.vision && <span className="badge rounded-full px-3 py-1">{tr(locale, "vision")}</span>}
        {m.imageGeneration && <span className="badge rounded-full px-3 py-1">{tr(locale, "imageGen")}</span>}
      </div>

      <h2 className="mt-10 text-lg font-semibold">{tr(locale, "pricingTitle")}</h2>
      {m.inputPer1MUsd != null && m.outputPer1MUsd != null ? (
        <p className="mt-2 text-sm">
          {tr(locale, "per1M")}: ${m.inputPer1MUsd} in / ${m.outputPer1MUsd} out
        </p>
      ) : (
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          {locale === "fa"
            ? "قیمت ثبت نشده است — پیش از استفاده با مستندات ارائه‌دهنده تأیید شود."
            : "No price stored in the registry — verify current pricing with the provider documentation."}
        </p>
      )}
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        {locale === "fa" ? "هزینه اعتباری" : "Credit cost"}: {m.creditPer1kIn}/1k in · {m.creditPer1kOut}/1k out
      </p>

      <dl className="mt-10 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm">
            <dt className="text-[var(--color-muted)]">{k}</dt>
            <dd className="text-end font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      {m.docsUrl && (
        <a href={m.docsUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block text-sm text-[#9db1ff] underline">
          {locale === "fa" ? "مستندات ارائه‌دهنده" : "Provider documentation"}
        </a>
      )}
      <p className="mt-6 text-xs text-[var(--color-muted)]">{tr(locale, "pricingNote")}</p>
    </div>
  );
}
