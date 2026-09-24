# AutoGenesis Redis Distributed Rate Limiting

## 1. Overview & Problem Statement

Prior to Phase 2, AutoGenesis enforced API rate limiting using an in-memory `Map` within a single Node.js process. In a horizontally scaled production deployment:
- Traffic is balanced across multiple application instances (containers or serverless pods).
- A client sending 300 requests would have requests scattered across 3 instances, consuming only 100 on each and completely bypassing a 100-request limit.
- Container restarts or deployments wiped out client rate counters, resetting their quota immediately.

To provide global rate enforcement across all server instances, AutoGenesis Phase 2 transitions rate limiting to a shared Redis foundation.

---

## 2. Redis Key Schema & Data Model

Rate limits are stored under a centralized namespace defined in `backend/services/redisKeys.js`:

```text
autogenesis:ratelimit:{scope}:{identifier}
```

### Examples
- IP-based rate limiting: `autogenesis:ratelimit:global:203.0.113.195`
- Authenticated user rate limiting: `autogenesis:ratelimit:orchestrate:user_usr_98a72f`
- Auth endpoint protection: `autogenesis:ratelimit:auth:client_192.0.2.1`

---

## 3. Atomic Counting & Expiration Semantics

Rate counting uses Redis atomic primitives:
1. `INCR key`: Atomically increments the counter. Returns the new integer value.
2. `EXPIRE key windowSeconds`: Executed on the first increment (`count <= cost`) to establish the fixed window TTL.
3. `TTL key`: Retrieves the remaining seconds until quota renewal.

Because Redis executes commands single-threaded per key, no race conditions can occur between concurrent requests hitting different application servers simultaneously.

---

## 4. Middleware & RFC Headers

The Express middleware (`backend/middleware/rateLimiter.js`) interfaces directly with `RateLimitRepository` and sets standard RFC rate limit headers on every response:

- `X-RateLimit-Limit`: Maximum requests permitted per window.
- `X-RateLimit-Remaining`: Remaining quota in the current window.
- `X-RateLimit-Reset`: Unix timestamp (in seconds) when the window resets.

### HTTP 429 Payload Format
When quota is exceeded (`count > max`), the middleware halts downstream route execution and returns HTTP 429:
```json
{
  "error": "Too many requests from this IP, please try again later.",
  "retryAfter": 42
}
```

---

## 5. Resilience & Degraded Mode (Fail-Open)

If Redis encounters network timeouts or connection drops:
1. `RateLimitRepository.consume()` catches the exception.
2. A structured warning is emitted with redacted client identifiers.
3. The method returns `allowed: true` with `degraded: true` flag.
4. Requests continue to be served rather than throwing internal 500 errors to legitimate users during temporary cache degradation.
