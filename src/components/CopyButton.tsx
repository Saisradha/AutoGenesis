"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be unavailable (e.g. insecure context); fail silently.
    }
  }

  return (
    <button
      onClick={handleCopy}
      aria-label="Copy install command"
      className="flex items-center gap-1.5 text-slate-500 hover:text-white transition-colors text-sm"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#00C896]" />
          <span className="text-[#00C896]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          Copy
        </>
      )}
    </button>
  );
}
