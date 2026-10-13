import Link from "next/link";
import { listModels } from "@/lib/catalog";
import { getLocale, tr } from "@/lib/i18nServer";

export default async function ModelsPage() {
  const locale = await getLocale();
  const models = await listModels();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-bold">{tr(locale, "modelsTitle")}</h1>
      <p className="mt-2 max-w-2xl text-[var(--color-muted)]">{tr(locale, "modelsSub")}</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {models.map((m) => (
          <Link
            key={m.slug}
            href={`/models/${m.slug}`}
            className="glass flex flex-col rounded-2xl p-5 transition-colors hover:border-[var(--color-accent)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{m.displayName}</h2>
              <span className={`badge rounded-full px-2 py-0.5 text-[11px] ${m.available ? "" : "opacity-60"}`}>
                {m.available ? tr(locale, "available") : tr(locale, "unavailable")}
              </span>
            </div>
            <p className="mt-2 line-clamp-3 flex-1 text-sm text-[var(--color-muted)]">{m.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
              {m.reasoning && <span className="badge rounded-full px-2 py-0.5">{tr(locale, "reasoning")}</span>}
              {m.toolCalling && <span className="badge rounded-full px-2 py-0.5">{tr(locale, "tools")}</span>}
              {m.vision && <span className="badge rounded-full px-2 py-0.5">{tr(locale, "vision")}</span>}
              {m.imageGeneration && <span className="badge rounded-full px-2 py-0.5">{tr(locale, "imageGen")}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
