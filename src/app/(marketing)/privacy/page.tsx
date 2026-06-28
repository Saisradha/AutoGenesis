export const metadata = {
  title: "Privacy Policy | AutoGenesis AI",
  description: "Privacy Policy for AutoGenesis.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen pt-32 pb-24 relative bg-[#05020D] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,77,255,0.06)_0%,transparent_70%)] pointer-events-none" />
      <div className="container mx-auto px-6 max-w-3xl relative z-10">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight text-white">
          Privacy Policy
        </h1>
        <p className="text-sm mb-12" style={{ color: "rgba(255,255,255,0.4)" }}>
          Last updated: June 2026
        </p>

        <div className="space-y-8 text-slate-400 leading-relaxed text-[15px]">
          <section>
            <h2 className="text-lg font-bold text-white mb-2">1. Information We Collect</h2>
            <p>
              When you create an account, we collect your email address and basic profile information
              from your chosen sign-in method (email/password, Google, GitHub, or phone). When you use
              the product, we store the projects, prompts, and settings you create.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">2. How We Use Your Information</h2>
            <p>
              We use your information to operate and improve the Service: authenticating you, storing
              your projects, and sending prompts you submit to our AI provider to generate a build plan
              and starter code on your behalf.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">3. Third-Party Processors</h2>
            <p>
              We use Supabase for authentication and data storage, and Anthropic&apos;s API to generate
              build plans and code from the prompts you submit. These providers process data solely to
              deliver the Service.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">4. Data Retention &amp; Deletion</h2>
            <p>
              Your projects remain in your account until you delete them or close your account. You can
              delete any project at any time from the dashboard.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">5. Your Choices</h2>
            <p>
              You can review, update, or delete your project data directly from the dashboard, or
              contact us to request deletion of your account entirely.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-white mb-2">6. Contact</h2>
            <p>
              Questions about this policy? Reach us at{" "}
              <a href="mailto:privacy@autogenesis.dev" className="text-[#00C896] hover:underline">
                privacy@autogenesis.dev
              </a>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
