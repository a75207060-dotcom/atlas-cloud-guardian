import Link from "next/link";
import { getLocale, tr } from "@/lib/i18nServer";
import { DAILY_FREE_CREDITS } from "@/lib/credits";

export default async function PricingPage() {
  const locale = await getLocale();
  const fa = locale === "fa";
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-16">
      <h1 className="text-3xl font-bold">{tr(locale, "pricingTitle")}</h1>
      <p className="mt-2 text-[var(--color-muted)]">{tr(locale, "paidValue")}</p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="glass rounded-2xl p-6">
          <h2 className="text-lg font-semibold">{tr(locale, "freePlan")}</h2>
          <p className="mt-1 text-4xl font-bold">
            {DAILY_FREE_CREDITS}
            <span className="ms-2 text-sm font-normal text-[var(--color-muted)]">
              {fa ? "اعتبار / روز" : "credits / day"}
            </span>
          </p>
          <p className="mt-3 text-sm text-[var(--color-muted)]">{tr(locale, "freePlanDesc")}</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>✓ {fa ? "دسترسی به کاتالوگ کامل مدل‌ها" : "Access to the full model catalog"}</li>
            <li>✓ {fa ? "گفت‌وگوی استریم" : "Streaming chat"}</li>
            <li>✓ {fa ? "کسر شفاف اعتبار" : "Transparent credit metering"}</li>
            <li>✓ {fa ? "بازنشانی روزانه ۰۰:۰۰ UTC" : "Daily reset at 00:00 UTC"}</li>
          </ul>
          <Link href="/signup" className="btn-primary mt-6 inline-block rounded-xl px-5 py-2.5 text-sm font-medium">
            {tr(locale, "freePlanCta")}
          </Link>
        </div>
        <div className="glass rounded-2xl p-6 opacity-80">
          <h2 className="text-lg font-semibold">{fa ? "پلن‌های پولی" : "Paid plans"}</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {fa
              ? "پلن‌های پرداختی (شروع، حرفه‌ای، سازمانی) در مسیر توسعه‌اند: اعتبار بیشتر، محدودیت بالاتر، اولویت اجرا و امکانات تیمی. در این نسخه فعال نیستند و هیچ پرداخت جعلی شبیه‌سازی نمی‌شود."
              : "Starter / Pro / Business plans are on the roadmap: more credits, higher limits, priority execution and team features. They are not yet purchasable in this build — no fake checkout is simulated."}
          </p>
        </div>
      </div>
      <p className="mt-8 text-xs text-[var(--color-muted)]">{tr(locale, "pricingNote")}</p>
    </div>
  );
}
