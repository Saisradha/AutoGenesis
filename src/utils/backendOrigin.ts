export function getBackendUrl(): string {
  const configured = process.env.BACKEND_URL?.trim() || process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  const production = process.env.NODE_ENV === "production";
  if (!configured) return production ? "" : "http://127.0.0.1:5000";
  try {
    const url = new URL(configured);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.search || url.hash || url.pathname !== "/") return "";
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (production && (url.protocol !== "https:" || host === "localhost" || host.endsWith(".localhost") ||
        host.startsWith("127.") || host === "[::1]" || host === "0.0.0.0")) return "";
    return url.origin;
  } catch {
    return "";
  }
}
