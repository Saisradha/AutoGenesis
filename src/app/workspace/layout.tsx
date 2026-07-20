export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen bg-[#050F0A]">
      <div className="relative z-10 h-full min-h-screen flex flex-col">{children}</div>
    </div>
  );
}
