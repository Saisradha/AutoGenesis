"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Mail, Loader2, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useMemo, Suspense } from "react";
import { createClient } from "@/utils/supabase/client";
import { LogoIcon } from "@/components/Logo";

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => {
    return typeof window !== "undefined" ? createClient() : (null as unknown as ReturnType<typeof createClient>);
  }, []);

  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError(null);

    try {
      const client = supabase || createClient();
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      setLoading(false);
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("failed to fetch") || msg.includes("network")) {
          setError("Unable to connect to Supabase project (dpwsjbqfneywdqaejuwg.supabase.co). The project is paused. Please unpause it at supabase.com/dashboard.");
        } else {
          setError(error.message);
        }
        return;
      }

      setSubmitted(true);
    } catch (err: any) {
      setLoading(false);
      setError("Unable to reach Supabase project (dpwsjbqfneywdqaejuwg.supabase.co). The project appears to be paused in your Supabase dashboard.");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center relative overflow-hidden bg-[#020a0e] font-sans p-4">
      {/* Background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_100%_at_50%_0%,#001a0f_0%,#020a0e_40%,#05021a_70%,#000810_100%)]" />
        <div className="absolute w-[600px] h-[600px] top-[-10%] left-[-10%] rounded-full bg-[radial-gradient(circle,rgba(0,200,130,0.18)_0%,transparent_70%)] blur-[70px]" />
        <div className="absolute w-[500px] h-[500px] bottom-[-10%] right-[-5%] rounded-full bg-[radial-gradient(circle,rgba(0,180,255,0.15)_0%,transparent_70%)] blur-[80px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-3xl p-8 bg-white/[0.06] backdrop-blur-2xl border border-white/10 shadow-2xl space-y-6">
          <button
            onClick={() => router.push("/login")}
            className="flex items-center gap-2 text-xs font-semibold text-white/50 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Login
          </button>

          <div className="flex flex-col items-center text-center space-y-2">
            <LogoIcon size={44} />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Reset your password</h1>
            <p className="text-xs text-white/40 leading-relaxed">
              Enter your account email address and we&apos;ll send you a password reset link.
            </p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="p-3 rounded-xl text-xs text-red-300 bg-red-500/10 border border-red-500/20"
              >
                {error}
              </motion.div>
            )}

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-3"
              >
                <CheckCircle className="w-10 h-10 text-[#00C896] mx-auto" />
                <h3 className="text-sm font-bold text-white">Reset email sent</h3>
                <p className="text-xs text-white/50">
                  Check your inbox for <span className="text-white font-medium">{email}</span>. Click the link inside to set a new password.
                </p>
                <Link
                  href="/login"
                  className="inline-block mt-2 text-xs font-semibold text-[#00C896] hover:underline"
                >
                  Return to login
                </Link>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="relative">
                  <Mail className="w-4 h-4 text-white/30 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.07] border border-white/15 text-white text-sm outline-none focus:border-[#00C896] focus:ring-2 focus:ring-[#00C896]/20 transition-all placeholder:text-white/30"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !email}
                  className="w-full py-3.5 px-6 rounded-full font-bold text-sm text-white bg-gradient-to-r from-[#00d4aa] via-[#0099ff] to-[#7C4DFF] hover:shadow-[0_8px_30px_rgba(0,200,150,0.4)] disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-2 border-none"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Send Reset Link"
                  )}
                </button>
              </form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </main>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#020a0e] text-white/50 text-sm">
        <Loader2 className="w-6 h-6 animate-spin text-[#00C896]" />
      </div>
    }>
      <ForgotPasswordContent />
    </Suspense>
  );
}
