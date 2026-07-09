import { createOpenAiCompatibleHostProvider } from "./openAiCompatibleHostProvider.js";
import { createProceduralHostProvider } from "./proceduralHostProvider.js";

export function createAiHostProvider(aiConfiguration) {
  const selectedProviderConfiguration = aiConfiguration.providers[aiConfiguration.selectedProviderName];

  if (!selectedProviderConfiguration || selectedProviderConfiguration.providerName === "procedural") {
    return createProceduralHostProvider();
  }

  if (selectedProviderConfiguration.providerName === "zai" || selectedProviderConfiguration.providerName === "openai-compatible") {
    return createOpenAiCompatibleHostProvider({
      ...selectedProviderConfiguration,
      responseTimeoutMs: aiConfiguration.responseTimeoutMs,
      fallbackToProcedural: aiConfiguration.fallbackToProcedural
    });
  }

  return createProceduralHostProvider();
}
