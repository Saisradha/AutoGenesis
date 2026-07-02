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
  if (files.length === 0) return "";

  // Filter JS/TS files and CSS files
  const cssFiles = files.filter((f) => f.path.endsWith(".css"));
  const allCss = cssFiles.map((f) => `/* --- ${f.path} --- */\n${f.content}`).join("\n\n");

  const escapedFiles = JSON.stringify(
    files.map((f) => ({
      path: f.path,
      content: f.content,
      language: f.language,
    }))
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Live Preview</title>
  <!-- Load React and ReactDOM from CDN -->
  <script src="https://unpkg.com/react@18/umd/react.development.js" crossorigin></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js" crossorigin></script>
  <!-- Load Babel Standalone for in-browser transpilation -->
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <!-- Load Lucide icons pack (umd version for CDN load) -->
  <script src="https://unpkg.com/lucide@latest/dist/umd/lucide.js"></script>

  <!-- Tailwind CSS CDN for utility classes -->
  <script src="https://cdn.tailwindcss.com"></script>

  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: #0f172a;
      color: #f8fafc;
    }
    ${allCss}
  </style>
</head>
<body>
  <div id="root"></div>

  <script>
    window.__projectFiles = ${escapedFiles};

    // Virtual filesystem module registry
    const modules = {};
    const exportsRegistry = {};

    // Custom UMD Module resolver
    function resolvePath(importPath) {
      if (importPath === 'react' || importPath === 'react-dom' || importPath === 'lucide-react') {
        return importPath;
      }

      // E.g. "./components/ContactForm" or "../App"
      let clean = importPath;
      if (clean.startsWith("./") || clean.startsWith("../")) {
        const parts = clean.split("/");
        const baseName = parts[parts.length - 1].replace(/\.[^/.]+$/, ""); // strip extension

        const found = window.__projectFiles.find(f => {
          const ext = f.path.split(".").pop().toLowerCase();
          if (!["js", "jsx", "ts", "tsx"].includes(ext)) return false;
          const fileBase = f.path.split("/").pop().split(".")[0];
          return fileBase === baseName;
        });
        if (found) return found.path;
      }

      const exact = window.__projectFiles.find(f => f.path === clean || f.path === clean + ".tsx" || f.path === clean + ".ts" || f.path === clean + ".jsx" || f.path === clean + ".js");
      return exact ? exact.path : clean;
    }

    function require(modulePath) {
      const resolved = resolvePath(modulePath);

      if (exportsRegistry[resolved]) {
        return exportsRegistry[resolved];
      }

      if (resolved === 'react') return window.React;
      if (resolved === 'react-dom') return window.ReactDOM;
      if (resolved === 'lucide-react') {
        // Mock lucide icons using the global UMD bundle or dynamic element fallback
        return new Proxy({}, {
          get: (target, prop) => {
            return function(props) {
              const IconComp = window.lucide ? window.lucide[prop] : null;
              if (IconComp) {
                // If lucide library is loaded, build standard component
                return React.createElement('span', { 
                  style: { display: 'inline-flex', alignItems: 'center' },
                  dangerouslySetInnerHTML: { __html: window.lucide.createSvg(prop) } 
                });
              }
              return React.createElement('span', { className: 'lucide-fallback' }, prop);
            };
          }
        });
      }

      const moduleFunc = modules[resolved];
      if (!moduleFunc) {
        throw new Error("Cannot find module: " + modulePath);
      }

      const module = { exports: {} };
      exportsRegistry[resolved] = module.exports;
      moduleFunc(module.exports, require, module);
      exportsRegistry[resolved] = module.exports;
      return module.exports;
    }

    // Compile all JS/TS modules using Babel
    console.log("Transpiling files...");
    window.__projectFiles.forEach(file => {
      if (file.path.endsWith(".js") || file.path.endsWith(".jsx") || file.path.endsWith(".ts") || file.path.endsWith(".tsx")) {
        try {
          const transpiled = Babel.transform(file.content, {
            presets: ['react', 'typescript', ['env', { modules: 'commonjs' }]]
          }).code;

          // Define module function wrapper
          modules[file.path] = new Function("exports", "require", "module", transpiled);
        } catch (err) {
          console.error("Transpilation error in " + file.path + ":", err);
        }
      }
    });

    // Run the main entry point
    try {
      const mainEntry = window.__projectFiles.find(f => 
        f.path === "src/app/page.tsx" || 
        f.path === "src/app/page.jsx" ||
        f.path === "app/page.tsx" ||
        f.path === "app/page.jsx" ||
        f.path === "src/main.tsx" || 
        f.path === "src/main.jsx" || 
        f.path === "src/index.tsx" || 
        f.path === "src/index.jsx" || 
        f.path === "src/App.tsx" || 
        f.path === "src/App.jsx" || 
        f.path === "App.tsx"
      )?.path;

      if (mainEntry) {
        console.log("Bootstrapping entry module: " + mainEntry);
        const entryModule = require(mainEntry);
        
        // Render to root if it exports a default component
        const AppComp = entryModule.default || entryModule.App;
        if (AppComp) {
          const rootEl = document.getElementById("root");
          const root = ReactDOM.createRoot(rootEl);
          root.render(React.createElement(AppComp));
          console.log("Rendered successfully.");
        }
      } else {
        console.warn("No suitable entry module found to render.");
      }
    } catch (err) {
      console.error("Runtime execution error:", err);
      document.getElementById("root").innerHTML = \`
        <div style="padding:20px;color:#fca5a5;background:#ef44440a;border:1px solid #ef44441a;border-radius:10px;margin:20px;">
          <h3>Runtime Execution Error</h3>
          <pre style="font-size:11px;overflow-x:auto;">\${err.message}\\n\\n\${err.stack}</pre>
        </div>
      \`;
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
