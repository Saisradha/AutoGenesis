import { describe, it, expect } from "vitest";
import { sanitizeCodeContent } from "@/components/LiveWorkspace";

describe("sanitizeCodeContent", () => {
  it("converts literal \\n into real newline characters", () => {
    const raw = "<!DOCTYPE html>\\n<html lang=\\\"en\\\">\\n<head>\\n  <title>Test</title>\\n</head>";
    const cleaned = sanitizeCodeContent(raw);

    expect(cleaned).toContain("\n");
    expect(cleaned).not.toContain("\\n");
    expect(cleaned).toContain('<html lang="en">');
    expect(cleaned).toContain("<title>Test</title>");
  });

  it("converts literal \\\" into real double quotes", () => {
    const raw = '<button class=\\"btn-primary\\" id=\\"submit\\">Click</button>';
    const cleaned = sanitizeCodeContent(raw);

    expect(cleaned).toBe('<button class="btn-primary" id="submit">Click</button>');
  });

  it("handles outer JSON string quotation wraps", () => {
    const raw = '"<!DOCTYPE html>\\n<html>\\n</html>"';
    const cleaned = sanitizeCodeContent(raw);

    expect(cleaned.startsWith('"')).toBe(false);
    expect(cleaned.endsWith('"')).toBe(false);
    expect(cleaned).toBe("<!DOCTYPE html>\n<html>\n</html>");
  });

  it("returns unchanged text when already properly formatted", () => {
    const normal = "<!DOCTYPE html>\n<html lang=\"en\">\n<body>Hello</body>\n</html>";
    const cleaned = sanitizeCodeContent(normal);

    expect(cleaned).toBe(normal);
  });

  it("handles empty or non-string inputs safely", () => {
    expect(sanitizeCodeContent("")).toBe("");
    expect(sanitizeCodeContent(null as unknown as string)).toBe("");
    expect(sanitizeCodeContent(undefined as unknown as string)).toBe("");
  });
});
