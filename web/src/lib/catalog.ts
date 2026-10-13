import { prisma } from "@/lib/db";
import { getProviderConfig } from "@/lib/providers";

export type ModelCard = {
  slug: string;
  displayName: string;
  providerSlug: string;
  providerModelId: string;
  family: string;
  category: string;
  description: string;
  contextWindow: number | null;
  reasoning: boolean;
  toolCalling: boolean;
  vision: boolean;
  imageGeneration: boolean;
  inputPer1MUsd: number | null;
  outputPer1MUsd: number | null;
  creditPer1kIn: number;
  creditPer1kOut: number;
  status: string;
  featured: boolean;
  docsUrl: string | null;
  verification: string;
  available: boolean;
};

function toCard(m: Awaited<ReturnType<typeof prisma.modelRecord.findFirst>>): ModelCard | null {
  if (!m) return null;
  return {
    ...m,
    contextWindow: m.contextWindow ?? null,
    inputPer1MUsd: m.inputPer1MUsd ?? null,
    outputPer1MUsd: m.outputPer1MUsd ?? null,
    docsUrl: m.docsUrl ?? null,
    available: getProviderConfig(m.providerSlug) !== null && m.status === "active",
  };
}

export async function listModels(): Promise<ModelCard[]> {
  const models = await prisma.modelRecord.findMany({
    where: { status: { in: ["active", "draft"] } },
    orderBy: [{ featured: "desc" }, { slug: "asc" }],
  });
  return models.map((m) => toCard(m)!);
}

export async function getModel(slug: string): Promise<ModelCard | null> {
  return toCard(await prisma.modelRecord.findUnique({ where: { slug } }));
}
