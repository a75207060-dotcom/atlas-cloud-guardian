import { cookies } from "next/headers";
import { LOCALE_COOKIE, type Locale, dictionaries, type DictKey } from "@/lib/i18n";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(LOCALE_COOKIE)?.value === "fa" ? "fa" : "en";
}

export function tr(locale: Locale, key: DictKey) {
  return dictionaries[locale][key];
}
