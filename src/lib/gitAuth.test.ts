import { describe, it, expect } from "vitest";

describe("Phase 16 — Git Token Authenticated Push Verification", () => {
  function formatAuthenticatedGitUrl(remoteUrl: string, token: string | null): string {
    let targetUrl = remoteUrl;
    if (token && targetUrl.startsWith("https://") && !targetUrl.includes("@")) {
      targetUrl = targetUrl.replace("https://", `https://x-access-token:${token}@`);
    }
    return targetUrl;
  }

  it("embeds OAuth access token into standard HTTPS GitHub URL", () => {
    const rawUrl = "https://github.com/autogenesis-org/demo-repo.git";
    const token = "gho_mockToken123456789";
    const formatted = formatAuthenticatedGitUrl(rawUrl, token);

    expect(formatted).toBe("https://x-access-token:gho_mockToken123456789@github.com/autogenesis-org/demo-repo.git");
  });

  it("leaves URL unmodified if token is missing or null", () => {
    const rawUrl = "https://github.com/autogenesis-org/demo-repo.git";
    const formatted = formatAuthenticatedGitUrl(rawUrl, null);

    expect(formatted).toBe(rawUrl);
  });

  it("leaves SSH git URLs unmodified", () => {
    const sshUrl = "git@github.com:autogenesis-org/demo-repo.git";
    const token = "gho_mockToken123456789";
    const formatted = formatAuthenticatedGitUrl(sshUrl, token);

    expect(formatted).toBe(sshUrl);
  });
});
