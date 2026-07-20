import NetworkBackground from "@/components/NetworkBackground";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen bg-transparent">
      <NetworkBackground />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
