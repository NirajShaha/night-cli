import { anthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { openai } from "@ai-sdk/openai";
import { env } from "../config";
import {
  findSupportedChatModel,
  type SupportedChatModel,
  type SupportedChatModelId,
  type SupportedProvider,
} from "@nightcli/shared";
import type { ProviderOptions } from "@ai-sdk/provider-utils";
import type { LanguageModel } from "ai";

type AnthropicModelId = Extract<SupportedChatModel, { provider: "anthropic" }>["id"];
type OpenAIModelId = Extract<SupportedChatModel, { provider: "openai" }>["id"];
type GeminiModelId = Extract<SupportedChatModel, { provider: "google" }>["id"];
type GroqModelId = Extract<SupportedChatModel, { provider: "groq" }>["id"];

export type ResolvedModel = {
  model: LanguageModel;
  provider: SupportedProvider;
  modelId: SupportedChatModelId;
  providerOptions?: ProviderOptions;
};

const ANTHROPIC_PROVIDER_OPTIONS: Partial<Record<AnthropicModelId, ProviderOptions>> = {
  "claude-opus-4-6": {
    anthropic: {
      thinking: {
        type: "enabled",
        budgetTokens: 10000,
      }
    },
  },
  "claude-sonnet-4-6": {
    anthropic: {
      thinking: {
        type: "enabled",
        budgetTokens: 10000,
      },
    },
  },
};

const OPENAI_PROVIDER_OPTIONS: Partial<Record<OpenAIModelId, ProviderOptions>> = {
  "gpt-5-nano": {
    openai: {
      thinking: {
        type: "enabled",
        reasoningSummary: "detailed",
      }
    },
  },
  "gpt-oss-20b": {
    openai: {
      thinking: {
        type: "enabled",
        reasoningSummary: "detailed",
      }
    },
  }
};

function assertUnsupportedProvider(provider: never): never {
  throw new Error(`Unsupported provider: ${provider}`);
};

function resolveAnthropicModel(modelId: AnthropicModelId): ResolvedModel {
  return {
    model: anthropic(modelId),
    provider: "anthropic",
    modelId,
    providerOptions: ANTHROPIC_PROVIDER_OPTIONS[modelId],
  };
};

function resolveOpenAIModel(modelId: OpenAIModelId): ResolvedModel {
  return {
    model: openai(modelId),
    provider: "openai",
    modelId,
    providerOptions: OPENAI_PROVIDER_OPTIONS[modelId],
  };
};

function getGeminiApiKey() {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is required for Gemini models");
  }
  return apiKey;
};

function getGroqApiKey() {
  const apiKey = env.GROQ_API_KEY || env.GROQ_GEMINI_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY environment variable is required for Groq models");
  }
  return apiKey;
};

function resolveGeminiModel(modelId: GeminiModelId): ResolvedModel {
  return {
    model: createGoogleGenerativeAI({ apiKey: getGeminiApiKey() })(modelId),
    provider: "google",
    modelId,
  };
};

function resolveGroqModel(modelId: GroqModelId): ResolvedModel {
  return {
    model: createGroq({ apiKey: getGroqApiKey() })(modelId),
    provider: "groq",
    modelId,
  };
};

function resolveSupportedChatModel(model: SupportedChatModel): ResolvedModel {
  const provider = model.provider;

  switch (provider) {
    case "anthropic":
      return resolveAnthropicModel(model.id);
    case "openai":
      return resolveOpenAIModel(model.id);
    case "google":
      return resolveGeminiModel(model.id as GeminiModelId);
    case "groq":
      return resolveGroqModel(model.id as GroqModelId);
    default:
      return assertUnsupportedProvider(provider);
  }
};

export const MODEL_UNAVAILABLE_MESSAGE =
  "This model isn't available on this server. Pick another model from /models.";

/** True only when the provider key needed by this model exists in this environment. */
export function isChatModelConfigured(modelId: string): boolean {
  const model = findSupportedChatModel(modelId);
  if (!model) return false;

  switch (model.provider) {
    case "anthropic":
      return Boolean(env.ANTHROPIC_API_KEY);
    case "openai":
      return Boolean(env.OPENAI_API_KEY);
    case "google":
      return Boolean(env.GEMINI_API_KEY);
    case "groq":
      return Boolean(env.GROQ_API_KEY || env.GROQ_GEMINI_KEY);
  }
};

export function isSupportedChatModel(modelId: string): modelId is SupportedChatModelId {
  return findSupportedChatModel(modelId) != null;
};

export function resolveChatModel(modelId: string): ResolvedModel {
  const model = findSupportedChatModel(modelId);
  if (!model) {
    throw new Error(`Unsupported model: ${modelId}`);
  }

  return resolveSupportedChatModel(model);
};