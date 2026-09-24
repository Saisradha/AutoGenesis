# AutoGenesis Redis Key Architecture & Namespace Standards

## 1. Root Prefix
All AutoGenesis keys use the centralized prefix:
```text
autogenesis:
```
This isolates application state from any shared Redis instance or co-located multi-tenant workloads.

---

## 2. Key Taxonomy & Schema

| Entity | Key Pattern | Type | Default TTL | Description |
| :--- | :--- | :---: | :---: | :--- |
| **Generation State** | `autogenesis:generation:{executionId}` | `Hash` | 3600s (1 hr) | In-flight and recently completed AI generation state, status, plan, and progress logs. |
| **Active Project Pointer** | `autogenesis:generation:active:{projectId}` | `String` | 3600s (1 hr) | Pointer mapping an active `projectId` to current running `executionId` for reconnect & deduplication. |
| **Distributed Project Lock** | `autogenesis:lock:project:{projectId}` | `String` | 120s (2 min) | Mutex lock preventing concurrent generation writes on the same project workspace. Stores owner token. |
| **Rate Limit Counter** | `autogenesis:ratelimit:{windowSec}:{identifier}` | `String` | `{windowSec}` | Atomic sliding window request counter tracking IP/user request frequency. |
| **AI Model Health** | `autogenesis:model-health:{modelId}` | `Hash` | 60s–300s | Tracks circuit breaker state (429 cooldown: 60s, 404 de-listing: 300s) shared across instances. |
| **Socket.IO Room Channel** | `autogenesis:socket:room:{roomId}` | `Pub/Sub` | Ephemeral | Cross-node WebSocket event broadcasting channel. |

---

## 3. Key Sanitization Rules
Dynamic user or model parameters can contain colons, whitespace, or unicode characters.
Before embedding dynamic identifiers into Redis keys:
1. `sanitizeKeyComponent(str)` strips internal colons (`:`) and replaces whitespace/newlines with underscores (`_`).
2. Model names (e.g. `meta-llama/llama-3.3-70b-instruct`) retain forward slashes (`/`) as valid entity paths.
3. `null` or `undefined` values default safely to `"anonymous"`.

---

## 4. Eviction Policy Recommendations
When configuring production Redis (Upstash, AWS ElastiCache, or Redis Cloud):
* **Maxmemory Policy**: `volatile-lru` or `volatile-ttl`
* All AutoGenesis keys carry explicit TTLs; `volatile-lru` guarantees that unexpired critical keys are retained while expired keys or older generation caches are evicted first under memory pressure.
