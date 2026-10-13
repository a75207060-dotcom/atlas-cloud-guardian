import type { Metadata } from "next";
import { Geist, Geist_Mono, Vazirmatn } from "next/font/google";
import "./globals.css";
import { getLocale } from "@/lib/i18nServer";
import { dirFor, dictionaries } from "@/lib/i18n";
import { SiteHeader } from "@/components/SiteHeader";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const vazirmatn = Vazirmatn({ variable: "--font-vazirmatn", subsets: ["arabic"] });

export const metadata: Metadata = {
  title: "Persian Agent — One platform for every AI workload",
  description:
    "Reason. Code. Create. Automate. Cloud AI, open-weight models and autonomous agents — in one platform. 500 free daily credits.",
  applicationName: "Persian Agent",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      dir={dirFor(locale)}
      className={`${geistSans.variable} ${geistMono.variable} ${vazirmatn.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <SiteHeader locale={locale} />
        <main className="flex flex-col flex-1">{children}</main>
        <footer className="border-t border-[var(--color-border)] px-6 py-6 text-center text-sm text-[var(--color-muted)]">
          {dictionaries[locale].footerNote}
        </footer>
      </body>
    </html>
  );
}
