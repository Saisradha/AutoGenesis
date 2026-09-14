import { describe, it, expect, vi } from "vitest";
import { bundleProjectFiles, createProjectPreviewBlobUrl } from "./projectPreview";

describe("bundleProjectFiles", () => {
  it("inlines linked CSS and script files into index.html", () => {
    const files = [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Hello World</h1>
  <script src="script.js"></script>
</body>
</html>`,
      },
      {
        path: "style.css",
        content: "body { background: #000; color: #fff; }",
      },
      {
        path: "script.js",
        content: "console.log('App initialized');",
      },
    ];

    const bundled = bundleProjectFiles(files);
    expect(bundled).toContain("<style data-source=\"style.css\">");
    expect(bundled).toContain("body { background: #000; color: #fff; }");
    expect(bundled).toContain("<script data-source=\"script.js\">");
    expect(bundled).toContain("console.log('App initialized');");
  });

  it("handles empty files gracefully", () => {
    const bundled = bundleProjectFiles([]);
    expect(bundled).toContain("Workspace has no files to preview");
  });

  it("preserves external script links such as CDN fonts or analytics", () => {
    const files = [
      {
        path: "index.html",
        content: `<!DOCTYPE html><html><head></head><body><script src="https://cdn.example.com/lib.js"></script></body></html>`,
      },
    ];

    const bundled = bundleProjectFiles(files);
    expect(bundled).toContain('src="https://cdn.example.com/lib.js"');
  });

  it("creates a valid blob URL using createProjectPreviewBlobUrl", () => {
    const createObjectURLMock = vi.fn().mockReturnValue("blob:http://localhost:3000/mock-uuid");
    vi.stubGlobal("URL", {
      createObjectURL: createObjectURLMock,
      revokeObjectURL: vi.fn(),
    });

    const files = [{ path: "index.html", content: "<h1>Test</h1>" }];
    const url = createProjectPreviewBlobUrl(files);
    expect(url).toBe("blob:http://localhost:3000/mock-uuid");
    expect(createObjectURLMock).toHaveBeenCalled();
  });
});
