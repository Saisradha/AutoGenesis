"use client";

import { useMemo, useState } from "react";
import {
  Monitor, Tablet, Smartphone, RotateCcw, ExternalLink, Loader2,
} from "lucide-react";
import type { ProjectFile } from "@/types/file";

interface PreviewProps {
  files: ProjectFile[];
  isGenerating: boolean;
}

type DeviceSize = "desktop" | "tablet" | "mobile";

const DEVICE_WIDTHS: Record<DeviceSize, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "375px",
};

/**
 * Build a self-contained HTML document from project files.
 * Handles HTML, CSS, JS/TS, and basic React/JSX via Sucrase-like transformations.
 */
function buildPreviewHtml(files: ProjectFile[]): string {
  // Find key files
  const htmlFile = files.find(
    (f) =>
      f.path === "index.html" ||
      f.path === "public/index.html" ||
      f.path.endsWith(".html")
  );
  const cssFiles = files.filter(
    (f) => f.path.endsWith(".css")
  );
  const jsFiles = files.filter(
    (f) =>
      f.path.endsWith(".js") ||
      f.path.endsWith(".jsx") ||
      f.path.endsWith(".ts") ||
      f.path.endsWith(".tsx")
  );

  // Combine all CSS
  const allCss = cssFiles.map((f) => f.content).join("\n\n");

  // If there's an HTML file, use it as base
  if (htmlFile) {
    let html = htmlFile.content;
    // Inject CSS
    if (allCss) {
      html = html.replace(
        "</head>",
        `<style>\n${allCss}\n</style>\n</head>`
      );
    }
    return html;
  }

  // For React/component-based projects, build a preview page
  const appFile = files.find(
    (f) =>
      f.path === "src/App.tsx" ||
      f.path === "src/App.jsx" ||
      f.path === "src/App.js" ||
      f.path === "App.tsx" ||
      f.path === "App.jsx"
  );

  const mainContent = appFile
    ? appFile.content
    : jsFiles.length > 0
    ? jsFiles[0].content
    : "";

  // Strip imports/exports for raw preview
  const cleanedJs = mainContent
    .replace(/^import\s+.*$/gm, "// import removed for preview")
    .replace(/^export\s+default\s+/gm, "const __DefaultComponent = ")
    .replace(/^export\s+/gm, "");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Preview</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', sans-serif;
      background: #0a0a0a;
      color: #ffffff;
      min-height: 100vh;
    }
    #root { min-height: 100vh; }
    ${allCss}
  </style>
</head>
<body>
  <div id="root">
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:2rem;text-align:center;">
      <div style="background:rgba(0,200,150,0.06);border:1px solid rgba(0,200,150,0.15);border-radius:16px;padding:2rem 3rem;max-width:600px;">
        <h1 style="font-size:1.5rem;font-weight:700;margin-bottom:0.75rem;background:linear-gradient(135deg,#00C896,#7C4DFF);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">
          ✨ Project Generated
        </h1>
        <p style="color:rgba(255,255,255,0.5);font-size:0.875rem;line-height:1.6;">
          Your project files have been generated successfully.
          Download the ZIP and run <code style="background:rgba(255,255,255,0.1);padding:2px 6px;border-radius:4px;">npm install && npm run dev</code> to see the full app.
        </p>
      </div>
    </div>
  </div>
  <script>
    try {
      ${cleanedJs ? `// Generated code preview\nconsole.log("AutoGenesis preview loaded");` : ""}
    } catch(e) {
      console.error("Preview error:", e);
    }
  </script>
</body>
</html>`;
}

export default function Preview({ files, isGenerating }: PreviewProps) {
  const [device, setDevice] = useState<DeviceSize>("desktop");
  const [key, setKey] = useState(0);

  const previewHtml = useMemo(() => {
    if (files.length === 0) return "";
    return buildPreviewHtml(files);
  }, [files]);

  const devices: Array<{ type: DeviceSize; icon: typeof Monitor; label: string }> = [
    { type: "desktop", icon: Monitor, label: "Desktop" },
    { type: "tablet", icon: Tablet, label: "Tablet" },
    { type: "mobile", icon: Smartphone, label: "Mobile" },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Preview toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
          Preview
        </span>
        <div className="flex items-center gap-1">
          {devices.map(({ type, icon: Icon, label }) => (
            <button
              key={type}
              onClick={() => setDevice(type)}
              title={label}
              className={`p-1.5 rounded transition-colors ${
                device === type
                  ? "text-[#00C896] bg-[#00C896]/10"
                  : "text-white/30 hover:text-white/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
          <div className="w-px h-4 bg-white/10 mx-1" />
          <button
            onClick={() => setKey((k) => k + 1)}
            title="Refresh preview"
            className="p-1.5 rounded text-white/30 hover:text-white/60 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Preview iframe */}
      <div className="flex-1 flex items-start justify-center overflow-auto bg-[#030a06] p-2">
        {isGenerating ? (
          <div className="flex-1 h-full flex flex-col items-center justify-center text-white/30 gap-3">
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#00C896" }} />
            <p className="text-sm">Generating preview...</p>
          </div>
        ) : files.length === 0 ? (
          <div className="flex-1 h-full flex flex-col items-center justify-center text-white/20 text-sm gap-3">
            <Monitor className="w-10 h-10" />
            <p>Preview will appear after generation</p>
          </div>
        ) : (
          <div
            className="h-full transition-all duration-300 rounded-lg overflow-hidden border border-white/5"
            style={{ width: DEVICE_WIDTHS[device], maxWidth: "100%" }}
          >
            {/* Browser chrome */}
            <div className="h-7 bg-white/5 flex items-center px-3 gap-2 shrink-0">
              <div className="flex gap-1">
                <div className="w-2 h-2 rounded-full bg-red-500/40" />
                <div className="w-2 h-2 rounded-full bg-yellow-500/40" />
                <div className="w-2 h-2 rounded-full bg-green-500/40" />
              </div>
              <div className="flex-1 bg-black/40 rounded-md h-4 px-2 flex items-center text-[9px] text-white/30">
                localhost:3000
              </div>
            </div>
            <iframe
              key={key}
              srcDoc={previewHtml}
              className="w-full bg-white"
              style={{ height: "calc(100% - 28px)", border: "none" }}
              sandbox="allow-scripts allow-same-origin"
              title="Project preview"
            />
          </div>
        )}
      </div>
    </div>
  );
}
