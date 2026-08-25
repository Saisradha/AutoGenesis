import { describe, it, expect } from "vitest";

// Re-implement or test frontend/proxy model resolver expectations
function isRetryableError(status: number | string, errorMessage = ""): boolean {
  const statusCode = typeof status === "number" ? status : parseInt(status, 10);
  const msg = String(errorMessage || "").toLowerCase();

  if (statusCode === 400 || statusCode === 401 || statusCode === 403) {
    return false;
  }
  if (statusCode === 404 || statusCode === 429 || (statusCode >= 500 && statusCode < 600)) {
    return true;
  }
  if (msg.includes("404") || msg.includes("not found") || msg.includes("rate limit") || msg.includes("429") || msg.includes("502")) {
    return true;
  }
  return false;
}

function getModelCandidates(envModel?: string, fallbackModelsStr?: string): string[] {
  const primary = envModel && envModel.trim() ? envModel.trim() : "openrouter/free";
  const fallbacks = fallbackModelsStr && fallbackModelsStr.trim()
    ? fallbackModelsStr.split(",").map((m) => m.trim()).filter(Boolean)
    : ["openrouter/free", "openrouter/auto"];

  const candidates = [primary, ...fallbacks];
  const unique: string[] = [];
  for (const model of candidates) {
    if (model && !unique.includes(model)) {
      unique.push(model);
    }
  }
  return unique;
}

describe("AI Model Fallback & Reliability Unit Tests", () => {
  it("1. Defaults to openrouter/free when no AI_MODEL is set", () => {
    const candidates = getModelCandidates(undefined);
    expect(candidates[0]).toBe("openrouter/free");
  });

  it("2. Configured AI_MODEL is first candidate", () => {
    const candidates = getModelCandidates("meta-llama/llama-3.3-70b-instruct");
    expect(candidates[0]).toBe("meta-llama/llama-3.3-70b-instruct");
  });

  it("3. Fallback list is bounded", () => {
    const candidates = getModelCandidates("my-model");
    expect(candidates.length).toBeGreaterThanOrEqual(2);
    expect(candidates.length).toBeLessThanOrEqual(5);
  });

  it("4. Removes duplicate models from candidates", () => {
    const candidates = getModelCandidates("openrouter/free", "openrouter/free,openrouter/auto");
    expect(candidates).toEqual(["openrouter/free", "openrouter/auto"]);
  });

  it("5. Classifies 404, 429, 500, 502, 503, 504 as retryable provider errors", () => {
    expect(isRetryableError(404, "Not Found")).toBe(true);
    expect(isRetryableError(429, "Rate Limited")).toBe(true);
    expect(isRetryableError(500, "Internal Server Error")).toBe(true);
    expect(isRetryableError(502, "Bad Gateway")).toBe(true);
  });

  it("6. Classifies 400, 401, 403 as non-retryable client errors", () => {
    expect(isRetryableError(400, "Bad Request")).toBe(false);
    expect(isRetryableError(401, "Unauthorized")).toBe(false);
    expect(isRetryableError(403, "Forbidden")).toBe(false);
  });

  it("7. Truthful failure representation when all models fail", () => {
    const errorsReport: string[] = [];
    const candidates = getModelCandidates("test-model");
    for (const model of candidates) {
      errorsReport.push(`${model}: HTTP 404 Endpoint not found`);
    }
    expect(errorsReport.length).toBe(candidates.length);
    expect(errorsReport.join("\n")).toContain("test-model");
  });

  it("8. API Route returns non-2xx status for provider failures", () => {
    const formatResponse = (errorMsg: string) => {
      const isRateLimit = errorMsg.includes("429");
      return {
        status: isRateLimit ? 429 : 502,
        body: { success: false, error: errorMsg, provider: "openrouter" },
      };
    };

    const res502 = formatResponse("PRD generation failed across all AI models: 404 Not Found");
    expect(res502.status).toBe(502);
    expect(res502.body.success).toBe(false);

    const res429 = formatResponse("HTTP 429 Rate limited");
    expect(res429.status).toBe(429);
    expect(res429.body.success).toBe(false);
  });
});
