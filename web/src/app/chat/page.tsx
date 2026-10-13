import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listModels } from "@/lib/catalog";
import { getLocale, tr } from "@/lib/i18nServer";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export default async function ChatPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locale = await getLocale();
  const models = (await listModels()).filter((m) => m.status === "active" && !m.imageGeneration);
  return (
    <ChatWorkspace
      labels={{
        newChat: tr(locale, "chatNew"),
        placeholder: tr(locale, "chatPlaceholder"),
        send: tr(locale, "chatSend"),
        modelPicker: tr(locale, "chatModelPicker"),
        reasoningLevel: tr(locale, "reasoningLevel"),
        empty: tr(locale, "chatEmpty"),
        costEstimate: tr(locale, "costEstimate"),
        creditsLow: tr(locale, "creditsLow"),
        needed: tr(locale, "needed"),
        have: tr(locale, "have"),
        waitOrUpgrade: tr(locale, "waitOrUpgrade"),
        modelUnavailable: tr(locale, "modelUnavailable"),
        errorTitle: tr(locale, "errorTitle"),
        retry: tr(locale, "retry"),
        freeCredits: tr(locale, "freeCredits"),
        resetsIn: tr(locale, "resetsIn"),
        remaining: tr(locale, "remaining"),
        stop: tr(locale, "stop"),
        you: tr(locale, "you"),
        assistant: tr(locale, "assistant"),
      }}
      models={models}
      userName={user.name ?? user.email}
    />
  );
}
