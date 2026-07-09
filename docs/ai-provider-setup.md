# AI Provider Setup

The server supports Z.ai now and keeps the provider boundary generic enough for other OpenAI-compatible APIs.

## Z.ai

The current `.env` uses:

```text
AI_PROVIDER=zai
ZAI_BASE_URL=https://api.z.ai/api/paas/v4
ZAI_MODEL=glm-5.2
```

Z.ai documents an OpenAI-compatible chat-completions endpoint. The server posts to:

```text
{baseUrl}/chat/completions
```

with a Bearer token from `ZAI_API_KEY`.

## Other OpenAI-Compatible APIs

Use:

```text
AI_PROVIDER=openai-compatible
AI_API_KEY=your-key
AI_BASE_URL=https://provider.example/v1
AI_MODEL=model-name
```

The provider must support a chat completions response with `choices[0].message.content`.

## Procedural Mode

Use this when developing without API calls:

```text
AI_PROVIDER=procedural
```

If `AI_FALLBACK_TO_PROCEDURAL=true`, the game keeps running with procedural narration when the configured AI provider times out or returns invalid JSON.
