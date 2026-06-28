export const metadata = {
  title: "Security | AutoGenesis AI",
  description: "How AutoGenesis protects your account and data.",
};

export default function SecurityPage() {
  return (
    <main className="min-h-screen pt-32 pb-24 relative bg-[#05020D] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,255,148,0.06)_0%,transparent_70%)] pointer-events-none" />
      <div className="container mx-auto px-6 max-w-3xl relative z-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight text-white">
          Security
        </h1>
        <p className="text-slate-400 text-lg mb-12">
          How we protect your account, your projects, and the prompts you send us.
        </p>

        <div className="space-y-8 text-slate-400 leading-relaxed text-[15px]">
          <section>
            <h2 className="text-lg font-bold text-white mb-2">Authentication</h2>
            <p>
              Sign-in is handled by Supabase Auth with industry-standard hashing for passwords, OAuth
              for Google and GitHub, and one-time codes for phone sign-in. Sessions are stored in
              HTTP-only cookies and refreshed server-side via middleware on every request.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">Data Isolation</h2>
            <p>
              Every project is protected by Row Level Security at the database level: a user can only
              ever read, update, or delete their own projects, enforced by the database itself rather
              than application code alone.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">AI Generation</h2>
            <p>
              Prompts you submit are sent directly to our AI provider over an encrypted connection to
              generate a build plan and starter code, and are not used to train models.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">Reporting a Concern</h2>
            <p>
              If you believe you&apos;ve found a security issue, please email{" "}
              <a href="mailto:security@autogenesis.dev" className="text-[#00C896] hover:underline">
                security@autogenesis.dev
              </a>{" "}
              rather than filing a public issue.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
