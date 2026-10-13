import { PrismaClient } from "../src/generated/prisma/client.js";

const prisma = new PrismaClient();

// Model catalog entries. Per platform policy: model slugs/IDs are candidate
// integrations; capabilities and pricing must be verified against official
// provider documentation (see `verification`) before being presented as facts.
// No benchmark scores or prices are fabricated — pricing stays null until verified.
const providers = [
  { slug: "openai", name: "OpenAI" },
  { slug: "anthropic", name: "Anthropic" },
  { slug: "xai", name: "xAI" },
  { slug: "deepseek", name: "DeepSeek" },
  { slug: "meta", name: "Meta (open-weight)" },
  { slug: "google", name: "Google DeepMind" },
];

const models = [
  {
    slug: "gpt-5-6-sol",
    displayName: "GPT-5.6 Sol",
    providerSlug: "openai",
    providerModelId: "gpt-5.6",
    family: "GPT-5.6",
    category: "reasoning",
    description:
      "OpenAI reasoning profile for advanced reasoning, software engineering and research. Reasoning effort is configurable; capabilities must be verified against current OpenAI documentation before production use.",
    contextWindow: null,
    reasoning: true,
    toolCalling: true,
    vision: true,
    imageGeneration: false,
    creditPer1kIn: 1.5,
    creditPer1kOut: 6,
    featured: true,
    docsUrl: "https://platform.openai.com/docs",
  },
  {
    slug: "grok-4-6",
    displayName: "Grok 4.6",
    providerSlug: "xai",
    providerModelId: "grok-4.6",
    family: "Grok",
    category: "reasoning",
    description:
      "xAI agentic profile for coding, multi-step workflows and tool calling. Reasoning effort is configurable; verify model ID and capabilities with xAI documentation.",
    contextWindow: null,
    reasoning: true,
    toolCalling: true,
    vision: true,
    imageGeneration: false,
    creditPer1kIn: 1.5,
    creditPer1kOut: 6,
    featured: true,
    docsUrl: "https://docs.x.ai",
  },
  {
    slug: "claude-opus-4-8",
    displayName: "Claude Opus 4.8",
    providerSlug: "anthropic",
    providerModelId: "claude-opus-4-8",
    family: "Claude",
    category: "coding",
    description:
      "Anthropic professional profile for coding, agent orchestration and long-context knowledge work. Verify model ID and capabilities with Anthropic documentation.",
    contextWindow: null,
    reasoning: true,
    toolCalling: true,
    vision: true,
    imageGeneration: false,
    creditPer1kIn: 1.5,
    creditPer1kOut: 7.5,
    featured: true,
    docsUrl: "https://docs.anthropic.com",
  },
  {
    slug: "deepseek-v4-pro",
    displayName: "DeepSeek V4 Pro",
    providerSlug: "deepseek",
    providerModelId: "deepseek-v4-pro",
    family: "DeepSeek",
    category: "coding",
    description:
      "DeepSeek reasoning/coding profile with OpenAI-compatible API patterns. Verify model ID and capabilities with DeepSeek documentation.",
    contextWindow: null,
    reasoning: true,
    toolCalling: true,
    vision: false,
    imageGeneration: false,
    creditPer1kIn: 0.5,
    creditPer1kOut: 2,
    featured: true,
    docsUrl: "https://api-docs.deepseek.com",
  },
  {
    slug: "llama-4-maverick",
    displayName: "Llama 4 Maverick",
    providerSlug: "meta",
    providerModelId: "meta-llama/Llama-4-Maverick-17B-128E-Instruct",
    family: "Llama 4",
    category: "open-weight",
    description:
      "Open-weight MoE model (17B active / 400B total, 128 experts per Meta's published architecture). Available through configured local or hosted runtimes (vLLM, Ollama); no cloud adapter is enabled in this build until a runtime endpoint is configured by the administrator.",
    contextWindow: null,
    reasoning: false,
    toolCalling: true,
    vision: true,
    imageGeneration: false,
    creditPer1kIn: 0.2,
    creditPer1kOut: 0.6,
    featured: true,
    docsUrl: "https://www.llama.com",
  },
  {
    slug: "nano-banana-2-1",
    displayName: "Nano Banana 2.1",
    providerSlug: "google",
    providerModelId: "nano-banana-2.1",
    family: "Nano Banana",
    category: "image",
    description:
      "Google DeepMind image generation/editing profile. The version is administrator-configurable; verify the exact provider model ID, capabilities and terms with Google documentation. Image generation studio is not enabled in this build.",
    contextWindow: null,
    reasoning: false,
    toolCalling: false,
    vision: true,
    imageGeneration: true,
    creditPer1kIn: 0,
    creditPer1kOut: 0,
    featured: true,
    docsUrl: "https://ai.google.dev/gemini-api/docs",
  },
];

async function main() {
  for (const p of providers) {
    await prisma.provider.upsert({ where: { slug: p.slug }, update: { name: p.name }, create: p });
  }
  for (const m of models) {
    await prisma.modelRecord.upsert({
      where: { slug: m.slug },
      update: { ...m },
      create: { ...m, status: "active" },
    });
  }
  console.log("Seed complete:", providers.length, "providers,", models.length, "models");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
