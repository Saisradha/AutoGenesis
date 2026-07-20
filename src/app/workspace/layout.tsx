import NetworkBackground from "@/components/NetworkBackground";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen bg-transparent">
      <NetworkBackground />
      <div className="relative z-10 h-full min-h-screen flex flex-col">{children}</div>
    </div>
  );
}
