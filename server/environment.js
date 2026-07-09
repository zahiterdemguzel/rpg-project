import dotenv from "dotenv";

dotenv.config();

const defaultZaiBaseUrl = "https://api.z.ai/api/paas/v4";
const defaultZaiModel = "glm-5.2";

export function readServerConfiguration() {
  const selectedProviderName = (process.env.AI_PROVIDER || "zai").trim().toLowerCase();

  return {
    port: readIntegerEnvironmentValue("PORT", 5173),
    ai: {
      selectedProviderName,
      fallbackToProcedural: readBooleanEnvironmentValue("AI_FALLBACK_TO_PROCEDURAL", true),
      responseTimeoutMs: readIntegerEnvironmentValue("AI_RESPONSE_TIMEOUT_MS", 12000),
      providers: {
        zai: {
          providerName: "zai",
          displayName: "Z.ai",
          apiKey: process.env.ZAI_API_KEY || process.env.AI_API_KEY || "",
          baseUrl: normalizeBaseUrl(process.env.ZAI_BASE_URL || process.env.AI_BASE_URL || defaultZaiBaseUrl),
          model: process.env.ZAI_MODEL || process.env.AI_MODEL || defaultZaiModel
        },
        "openai-compatible": {
          providerName: "openai-compatible",
          displayName: "OpenAI-compatible",
          apiKey: process.env.AI_API_KEY || "",
          baseUrl: normalizeBaseUrl(process.env.AI_BASE_URL || ""),
          model: process.env.AI_MODEL || ""
        },
        procedural: {
          providerName: "procedural",
          displayName: "Procedural host"
        }
      }
    }
  };
}

function readIntegerEnvironmentValue(environmentVariableName, fallbackValue) {
  const rawValue = process.env[environmentVariableName];

  if (!rawValue) {
    return fallbackValue;
  }

  const parsedValue = Number.parseInt(rawValue, 10);
  return Number.isFinite(parsedValue) ? parsedValue : fallbackValue;
}

function readBooleanEnvironmentValue(environmentVariableName, fallbackValue) {
  const rawValue = process.env[environmentVariableName];

  if (!rawValue) {
    return fallbackValue;
  }

  return ["1", "true", "yes", "on"].includes(rawValue.trim().toLowerCase());
}

function normalizeBaseUrl(baseUrl) {
  return baseUrl.replace(/\/+$/, "");
}
