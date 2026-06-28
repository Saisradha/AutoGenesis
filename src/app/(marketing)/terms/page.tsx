export const metadata = {
  title: "Terms of Service | AutoGenesis AI",
  description: "Terms of Service for AutoGenesis.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen pt-32 pb-24 relative bg-[#05020D] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,200,150,0.06)_0%,transparent_70%)] pointer-events-none" />
      <div className="container mx-auto px-6 max-w-3xl relative z-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight text-white">
          Terms of Service
        </h1>
        <p className="text-sm mb-12" style={{ color: "rgba(255,255,255,0.4)" }}>
          Last updated: June 2026
        </p>

        <div className="space-y-8 text-slate-400 leading-relaxed text-[15px]">
          <section>
            <h2 className="text-lg font-bold text-white mb-2">1. Acceptance of Terms</h2>
            <p>
              By creating an account or otherwise using AutoGenesis (the &ldquo;Service&rdquo;), you agree
              to be bound by these Terms of Service. If you do not agree, do not use the Service.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">2. The Service</h2>
            <p>
              AutoGenesis lets you describe a product idea and receive an AI-generated build plan and
              starter code. Generated output is provided &ldquo;as is&rdquo;: review it before relying on it,
              the same way you would review any code written by a third party.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">3. Your Account</h2>
            <p>
              You&apos;re responsible for safeguarding your account credentials and for any activity that
              occurs under your account. Tell us promptly if you suspect unauthorized access.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">4. Acceptable Use</h2>
            <p>
              Don&apos;t use the Service to generate or distribute malicious, infringing, or unlawful
              content, or to abuse, overload, or attempt to circumvent rate limits on our systems.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">5. Disclaimers &amp; Limitation of Liability</h2>
            <p>
              The Service is provided without warranties of any kind. To the maximum extent permitted
              by law, AutoGenesis is not liable for indirect, incidental, or consequential damages
              arising from your use of generated output.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">6. Changes</h2>
            <p>
              We may update these terms from time to time. Continued use of the Service after changes
              take effect constitutes acceptance of the revised terms.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
