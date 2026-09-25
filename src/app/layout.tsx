import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ErrorBoundary from "@/components/ErrorBoundary";
import PostHogProvider from "@/components/PostHogProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: "AutoGenesis — AI Operating System",
  description: "The world's first AI Operating System for autonomous product creation. Build, test, and deploy production apps from a single prompt.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark scroll-smooth" suppressHydrationWarning>
      <head>
        {/* Suppress unhandled errors from third-party Chrome extensions (e.g. CRX Emulator, CrossPilot) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function isExt(e) {
                  if (!e) return false;
                  var m = typeof e === 'string' ? e : (e.message || String(e || ''));
                  var s = e.stack || '';
                  var f = e.filename || '';
                  return m.indexOf('chrome: call method') !== -1 ||
                         m.indexOf('chrome-extension://') !== -1 ||
                         s.indexOf('chrome-extension://') !== -1 ||
                         f.indexOf('chrome-extension://') !== -1;
                }
                window.addEventListener('error', function(ev) {
                  if (isExt(ev.error) || (ev.filename && ev.filename.indexOf('chrome-extension://') !== -1) || (ev.message && ev.message.indexOf('chrome: call method') !== -1)) {
                    ev.stopImmediatePropagation();
                    ev.preventDefault();
                  }
                }, true);
                window.addEventListener('unhandledrejection', function(ev) {
                  if (isExt(ev.reason)) {
                    ev.stopImmediatePropagation();
                    ev.preventDefault();
                  }
                }, true);
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${inter.variable} font-sans bg-[#020e08] min-h-screen text-white antialiased`}
      >
        <ErrorBoundary>
          <PostHogProvider>
            {children}
          </PostHogProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
