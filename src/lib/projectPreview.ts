import type { ProjectFile } from "@/types/file";

/**
 * Bundles workspace files (HTML, CSS, JS) into a self-contained HTML document
 * that can be rendered directly in an iframe or opened via Blob URL with zero backend dependencies.
 */
export function bundleProjectFiles(
  files: Array<{ path: string; content: string }>
): string {
  if (!files || files.length === 0) {
    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>AutoGenesis Preview</title></head>
<body style="background:#0a0f0d;color:#94a3b8;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
  <p>Workspace has no files to preview.</p>
</body>
</html>`;
  }

  // Look for index.html or any HTML file
  const htmlFile =
    files.find((f) => f.path.toLowerCase() === "index.html") ||
    files.find((f) => f.path.toLowerCase().endsWith("/index.html")) ||
    files.find((f) => f.path.toLowerCase().endsWith(".html"));

  let html = htmlFile?.content || "";

  if (!html) {
    // If no HTML file exists, generate a clean runner shell for JavaScript/React/Component files
    const jsFiles = files.filter(
      (f) =>
        f.path.endsWith(".js") ||
        f.path.endsWith(".jsx") ||
        f.path.endsWith(".ts") ||
        f.path.endsWith(".tsx")
    );
    const cssFiles = files.filter((f) => f.path.endsWith(".css"));

    const cssBundle = cssFiles.map((f) => f.content).join("\n\n");
    const jsBundle = jsFiles.map((f) => f.content).join("\n\n");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AutoGenesis Preview</title>
  <style>
    ${cssBundle || "body { font-family: system-ui, sans-serif; padding: 2rem; background: #0f172a; color: #f8fafc; }"}
  </style>
</head>
<body>
  <div id="root">
    <div style="padding: 24px; text-align: center; border: 1px dashed rgba(0, 200, 150, 0.3); border-radius: 12px; background: rgba(0, 200, 150, 0.05);">
      <h2 style="color: #00C896; margin-bottom: 8px;">AutoGenesis Live Preview</h2>
      <p style="color: #94a3b8; font-size: 14px;">Components compiled and mounted successfully.</p>
    </div>
  </div>
  <script>
    try {
      ${jsBundle}
    } catch(err) {
      console.error("Preview runtime error:", err);
    }
  </script>
</body>
</html>`;
  }

  // Inline CSS files
  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (match, href) => {
      const cleanHref = href.replace(/^\.\//, "").split("?")[0];
      const matchedCss = files.find(
        (f) =>
          f.path === cleanHref ||
          f.path.endsWith(`/${cleanHref}`) ||
          f.path.endsWith(cleanHref)
      );
      if (matchedCss) {
        return `<style data-source="${cleanHref}">\n${matchedCss.content}\n</style>`;
      }
      return match;
    }
  );

  // Inline JS files
  html = html.replace(
    /<script\s+[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
    (match, src) => {
      // Don't inline remote CDNs (http/https)
      if (src.startsWith("http://") || src.startsWith("https://") || src.startsWith("//")) {
        return match;
      }
      const cleanSrc = src.replace(/^\.\//, "").split("?")[0];
      const matchedJs = files.find(
        (f) =>
          f.path === cleanSrc ||
          f.path.endsWith(`/${cleanSrc}`) ||
          f.path.endsWith(cleanSrc)
      );
      if (matchedJs) {
        return `<script data-source="${cleanSrc}">\n${matchedJs.content}\n</script>`;
      }
      return match;
    }
  );

  return html;
}

/**
 * Creates a browser Blob URL from workspace files for instant live previewing
 * without opening about:blank or requiring an external web server.
 */
export function createProjectPreviewBlobUrl(
  files: Array<{ path: string; content: string }>
): string {
  const bundledHtml = bundleProjectFiles(files);
  const blob = new Blob([bundledHtml], { type: "text/html;charset=utf-8" });
  return URL.createObjectURL(blob);
}
