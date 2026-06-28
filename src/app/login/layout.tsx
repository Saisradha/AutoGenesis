import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log In | AutoGenesis AI",
  description: "Log in to your AutoGenesis account to keep building.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
