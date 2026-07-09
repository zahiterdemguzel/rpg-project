import { createProceduralHostProvider } from "./proceduralHostProvider.js";

const proceduralHostProvider = createProceduralHostProvider();

export function createOpenAiCompatibleHostProvider(providerConfiguration) {
  return {
    name: providerConfiguration.providerName,
    displayName: providerConfiguration.displayName,
    async createHostScene(hostSceneRequest) {
      if (!providerConfiguration.apiKey || !providerConfiguration.baseUrl || !providerConfiguration.model) {
        return proceduralHostProvider.createHostScene({
          ...hostSceneRequest,
          fallbackReason: `${providerConfiguration.displayName} is missing API configuration.`
        });
      }

      try {
        const responsePayload = await requestChatCompletion(providerConfiguration, hostSceneRequest);
        const parsedHostScene = parseJsonObjectFromModelText(responsePayload);
        return sanitizeModelHostScene(parsedHostScene, hostSceneRequest.allowedActions, providerConfiguration.displayName);
      } catch (error) {
        if (!providerConfiguration.fallbackToProcedural) {
          throw error;
        }

        return proceduralHostProvider.createHostScene({
          ...hostSceneRequest,
          fallbackReason: `${providerConfiguration.displayName} fallback: ${error.message}`
        });
      }
    }
  };
}

async function requestChatCompletion(providerConfiguration, hostSceneRequest) {
  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => abortController.abort(), providerConfiguration.responseTimeoutMs);

  try {
    const response = await fetch(`${providerConfiguration.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": "en-US,en",
        Authorization: `Bearer ${providerConfiguration.apiKey}`
      },
      signal: abortController.signal,
      body: JSON.stringify({
        model: providerConfiguration.model,
        temperature: 0.85,
        stream: false,
        messages: [
          {
            role: "system",
            content: hostSceneRequest.systemInstructions
          },
          {
            role: "user",
            content: JSON.stringify(hostSceneRequest.hostContext)
          }
        ]
      })
    });

    if (!response.ok) {
      const responseText = await response.text();
      throw new Error(`chat completion failed with HTTP ${response.status}: ${responseText.slice(0, 240)}`);
    }

    const responseJson = await response.json();
    const modelText = responseJson?.choices?.[0]?.message?.content;

    if (!modelText) {
      throw new Error("chat completion returned no message content");
    }

    return modelText;
  } finally {
    clearTimeout(timeoutHandle);
  }
}

function parseJsonObjectFromModelText(modelText) {
  const trimmedText = modelText.trim();

  try {
    return JSON.parse(trimmedText);
  } catch {
    const jsonObjectMatch = trimmedText.match(/\{[\s\S]*\}/);

    if (!jsonObjectMatch) {
      throw new Error("model response did not contain a JSON object");
    }

    return JSON.parse(jsonObjectMatch[0]);
  }
}

function sanitizeModelHostScene(parsedHostScene, allowedActions, providerDisplayName) {
  const allowedActionById = new Map(allowedActions.map((action) => [action.id, action]));
  const sanitizedOptionTextById = {};

  for (const optionText of Array.isArray(parsedHostScene.optionTexts) ? parsedHostScene.optionTexts : []) {
    const matchingAllowedAction = allowedActionById.get(String(optionText.id || ""));

    if (!matchingAllowedAction) {
      continue;
    }

    sanitizedOptionTextById[matchingAllowedAction.id] = {
      label: sanitizeShortText(optionText.label, matchingAllowedAction.label, 72),
      description: sanitizeShortText(optionText.description, matchingAllowedAction.description, 180)
    };
  }

  return {
    source: providerDisplayName,
    narration: sanitizeLongText(parsedHostScene.narration, "The table quiets as the host weighs the party's next move.", 900),
    hostNotes: sanitizeLongText(parsedHostScene.hostNotes, "The server kept all dice, rules, and choices authoritative.", 420),
    optionTextById: sanitizedOptionTextById
  };
}

function sanitizeShortText(value, fallbackValue, maximumLength) {
  if (typeof value !== "string" || !value.trim()) {
    return fallbackValue;
  }

  return value.replace(/\s+/g, " ").trim().slice(0, maximumLength);
}

function sanitizeLongText(value, fallbackValue, maximumLength) {
  if (typeof value !== "string" || !value.trim()) {
    return fallbackValue;
  }

  return value.replace(/\s+/g, " ").trim().slice(0, maximumLength);
}
