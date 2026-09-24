# AutoGenesis Shared AI Model Health & Distributed Circuit Breakers

## 1. Overview & Problem Statement

AutoGenesis utilizes OpenRouter free AI model candidates with dynamic fallback tiers (e.g., `openrouter/free`, `cohere/north-mini-code:free`, `nvidia/nemotron-3.5-lightning:free`).
Free-tier AI providers frequently encounter:
- Provider rate limits (`HTTP 429 Too Many Requests`)
- Missing or delisted endpoints (`HTTP 404 Not Found`)
- Upstream outages (`HTTP 502 / 503 Bad Gateway`)
- High latency timeouts

In a multi-instance production cluster:
1. **Instance 1** encounters a 429 rate limit on `openrouter/free` and fails over.
2. A separate user request hits **Instance 2** two seconds later.
3. Without centralized health state, Instance 2 attempts the exact same rate-limited model, triggering another 429 error and causing user latency.

Phase 2 introduces **Shared AI Model Health** synchronized through Redis keys and TTLs.

---

## 2. Key Architecture & Data Format

Model circuit records are stored under:
```text
autogenesis:model-health:{modelId}
```

### Serialized Payload
```json
{
  "modelId": "openrouter/free",
  "failureCount": 1,
  "unhealthyUntil": 1727204500000,
  "lastCode": "AI_RATE_LIMITED",
  "lastError": "Rate limit exceeded (429)",
  "updatedAt": 1727204440000
}
```

The Redis key is saved with `EX <cooldownSeconds>`, allowing automatic eviction upon cooldown expiration.

---

## 3. Cooldown Durations & Repeat Multipliers

| Failure Category | HTTP Status / Pattern | Base Cooldown | Exponential Multiplier |
|---|---|---|---|
| **Rate Limit** | 429 / quota exceeded | 60 seconds | 1x to 3x (up to 180s) |
| **Model Unavailable** | 404 / no endpoints found | 300 seconds (5m) | 1x to 3x (up to 15m) |
| **Provider 5xx** | 500 / 502 / 503 / 504 | 45 seconds | 1x to 3x (up to 135s) |
| **Timeout / Deadline** | Timeout / deadline exceeded | 30 seconds | 1x to 3x (up to 90s) |
| **Network Error** | ECONNRESET / ECONNREFUSED | 15 seconds | 1x to 3x (up to 45s) |

---

## 4. Cluster Synchronization Workflow

1. Any worker or API server detecting an upstream AI failure calls `recordModelFailure(model, status, error)`.
2. `ModelHealthRepository.recordFailure` computes the cooldown and sets the Redis key with matching TTL.
3. When any other instance calls `getModelCandidatesAsync()`, cooling-down models are automatically filtered out.
4. Once the Redis TTL expires, Redis evicts the key, immediately making the model available across all nodes.
5. If a request succeeds on a model, `recordModelSuccess(model)` deletes the Redis record to clear any cooldown early.
