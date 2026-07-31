"use client";

import { useRouter } from "next/navigation";
import { Lock, Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useMemo, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { LogoIcon } from "@/components/Logo";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // Listen for auth state updates when user lands from email magic link
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        console.log("Password recovery token active");
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.updateUser({ password });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      router.push("/login");
    }, 2500);
  };

  return (
    <main className="min-h-screen flex items-center justify-center relative overflow-hidden bg-[#020a0e] font-sans p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_100%_at_50%_0%,#001a0f_0%,#020a0e_40%,#05021a_70%,#000810_100%)]" />
        <div className="absolute w-[600px] h-[600px] top-[-10%] left-[-10%] rounded-full bg-[radial-gradient(circle,rgba(0,200,130,0.18)_0%,transparent_70%)] blur-[70px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-3xl p-8 bg-white/[0.06] backdrop-blur-2xl border border-white/10 shadow-2xl space-y-6">
          <div className="flex flex-col items-center text-center space-y-2">
            <LogoIcon size={44} />
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Set new password</h1>
            <p className="text-xs text-white/40 leading-relaxed">
              Please enter and confirm your new account password below.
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

            {success ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-3"
              >
                <CheckCircle2 className="w-10 h-10 text-[#00C896] mx-auto" />
                <h3 className="text-sm font-bold text-white">Password Updated!</h3>
                <p className="text-xs text-white/50">
                  Your password has been successfully reset. Redirecting to login...
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="relative">
                  <Lock className="w-4 h-4 text-white/30 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full pl-11 pr-11 py-3 rounded-xl bg-white/[0.07] border border-white/15 text-white text-sm outline-none focus:border-[#00C896] focus:ring-2 focus:ring-[#00C896]/20 transition-all placeholder:text-white/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/80 bg-transparent border-none cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-white/30 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.07] border border-white/15 text-white text-sm outline-none focus:border-[#00C896] focus:ring-2 focus:ring-[#00C896]/20 transition-all placeholder:text-white/30"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !password}
                  className="w-full py-3.5 px-6 rounded-full font-bold text-sm text-white bg-gradient-to-r from-[#00d4aa] via-[#0099ff] to-[#7C4DFF] hover:shadow-[0_8px_30px_rgba(0,200,150,0.4)] disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-2 border-none"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Update Password"}
                </button>
              </form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </main>
  );
}
