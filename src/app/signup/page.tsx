"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Mail, User, Eye, EyeOff, Sparkles, CheckCircle2, Zap, ExternalLink, Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { LogoIcon } from "@/components/Logo";
import { logSafeAuthDiagnostic, classifyAuthError } from "@/lib/authErrorMapper";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

/* ─── Glass input ─── */
function GlassInput({ style: callerStyle, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      style={{
        width: "100%",
        background: "rgba(255,255,255,0.07)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        border: "1px solid rgba(255,255,255,0.14)",
        borderRadius: 12,
        padding: "12px 16px",
        color: "#ffffff",
        fontSize: 14,
        outline: "none",
        transition: "all 0.25s ease",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
        ...callerStyle,
      }}
      onFocus={(e) => {
        e.currentTarget.style.borderColor = "rgba(0,200,150,0.45)";
        e.currentTarget.style.boxShadow = "0 0 0 3px rgba(0,200,150,0.12), inset 0 1px 0 rgba(255,255,255,0.08)";
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        e.currentTarget.style.borderColor = "rgba(255,255,255,0.14)";
        e.currentTarget.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,0.08)";
        props.onBlur?.(e);
      }}
    />
  );
}

/* ─── Password field with show/hide toggle ─── */
function PasswordInput({
  id, value, onChange, placeholder, autoComplete, label,
}: {
  id: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string; autoComplete?: string; label: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: "relative", width: "100%" }}>
      <GlassInput
        id={id}
        type={show ? "text" : "password"}
        required
        value={value}
        onChange={onChange}
        placeholder={placeholder ?? label}
        className="su-placeholder"
        autoComplete={autoComplete ?? "new-password"}
        minLength={6}
        style={{ paddingRight: 44 }}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        tabIndex={-1}
        aria-label={show ? "Hide password" : "Show password"}
        style={{
          position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
          background: "none", border: "none", cursor: "pointer",
          color: "rgba(255,255,255,0.38)", padding: 4,
          display: "flex", alignItems: "center", transition: "color 0.2s",
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.38)"; }}
      >
        {show ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
      </button>
    </div>
  );
}

/* ─── Floating particle ─── */
function Particle({ style }: { style: React.CSSProperties }) {
  return (
    <div className="absolute rounded-full pointer-events-none" style={{
      width: 3, height: 3,
      background: "rgba(0,200,150,0.6)",
      boxShadow: "0 0 6px rgba(0,200,150,0.8)",
      animation: "lg-particle-float linear infinite", ...style,
    }} />
  );
}

const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 43 + 7) % 100}%`,
  top: `${(i * 57 + 12) % 100}%`,
  animationDuration: `${9 + (i % 6) * 2.4}s`,
  animationDelay: `${-(i * 1.5)}s`,
  opacity: 0.28 + (i % 5) * 0.1,
}));

export default function SignUpPage() {
  return (
    <Suspense fallback={null}>
      <SignUpContent />
    </Suspense>
  );
}

function SignUpContent() {
  const supabase = useMemo(() => {
    return typeof window !== "undefined" ? createClient() : (null as unknown as ReturnType<typeof createClient>);
  }, []);
  const router = useRouter();
  const searchParams = useSearchParams();

  const pendingPrompt = searchParams.get("prompt");
  const dashboardDestination = pendingPrompt
    ? `/dashboard?prompt=${encodeURIComponent(pendingPrompt)}`
    : "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [showRecoveryActions, setShowRecoveryActions] = useState(false);
  const [supabaseOffline, setSupabaseOffline] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleDirectPasswordReset = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Please enter your email address to receive a password reset link.");
      return;
    }
    setActionLoading(true);
    setError("");
    try {
      const redirectUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/reset-password`
          : undefined;
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        redirectUrl ? { redirectTo: redirectUrl } : undefined
      );
      setActionLoading(false);
      if (resetErr) {
        setError(resetErr.message);
      } else {
        setSuccess(
          `Password reset link sent to ${cleanEmail}! Please check your email inbox and spam folder.`
        );
      }
    } catch (err: any) {
      setActionLoading(false);
      setError(err?.message || "Failed to send password reset email.");
    }
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Please enter your email address to resend verification.");
      return;
    }
    setActionLoading(true);
    setError("");
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: cleanEmail,
      });
      setActionLoading(false);
      if (resendErr) {
        setError(resendErr.message);
      } else {
        setSuccess(
          `Verification link sent to ${cleanEmail}! Please check your email inbox and spam folder.`
        );
      }
    } catch (err: any) {
      setActionLoading(false);
      setError(err?.message || "Failed to resend confirmation email.");
    }
  };

  const isSupabaseNetworkError = (err: any): boolean => {
    if (!err) return false;
    const msg = (err.message || err.toString() || "").toLowerCase();
    return (
      msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("load failed") ||
      msg.includes("fetch failed") ||
      msg.includes("enotfound") ||
      msg.includes("dns_probe")
    );
  };

  /* Clear guest developer mode session */
  const clearGuestSession = () => {
    document.cookie = "autogenesis_guest_session=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    try {
      localStorage.removeItem("autogenesis_guest_session");
    } catch {}
  };

  /* Guest developer mode bypass */
  const handleGuestLogin = () => {
    document.cookie = "autogenesis_guest_session=true; path=/; max-age=86400; SameSite=Lax";
    try {
      localStorage.setItem("autogenesis_guest_session", "true");
    } catch {}
    router.push(dashboardDestination);
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getUser()
      .then(({ data }: { data: { user: any } }) => {
        if (data?.user) router.push(dashboardDestination);
      })
      .catch(() => {
        // Supabase network failure caught silently on load
      });
  }, [supabase, router, dashboardDestination]);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setShowRecoveryActions(false);
    setSupabaseOffline(false);

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    // Client-side password match validation
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!cleanEmail) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    if (!supabase) {
      setLoading(false);
      setError("Authentication service is not initialized. Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in your environment.");
      return;
    }
    try {
      clearGuestSession();
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: cleanName } },
      });

      // Safe diagnostic logging as required by Step 2
      logSafeAuthDiagnostic({
        operation: "signUp",
        success: !signUpError && !!signUpData?.user,
        status: signUpError?.status,
        code: signUpError?.code,
        message: signUpError?.message,
        hasUser: !!signUpData?.user,
        hasSession: !!signUpData?.session,
        isEmailConfirmed: !!signUpData?.user?.email_confirmed_at,
      });

      if (signUpError) {
        setLoading(false);
        const classified = classifyAuthError(signUpError);
        if (classified.type === "network_offline") {
          setSupabaseOffline(true);
        }
        setShowRecoveryActions(classified.type === "user_already_exists");
        setError(classified.userMessage);
        return;
      }

      // Check if user already exists (Supabase enumeration protection returns user with empty identities)
      if (
        signUpData?.user &&
        Array.isArray(signUpData.user.identities) &&
        signUpData.user.identities.length === 0
      ) {
        setShowRecoveryActions(true);
        setError(
          "An account with " + cleanEmail + " already exists. Please sign in or use your registered social login button."
        );
        setLoading(false);
        return;
      }

      // If email confirmation is disabled, Supabase returns a session immediately
      if (signUpData?.session) {
        clearGuestSession();
        window.location.href = dashboardDestination;
        return;
      }

      // Try signing in right away in case confirmation isn't strictly enforced
      try {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (!signInError) {
          clearGuestSession();
          window.location.href = dashboardDestination;
          return;
        }
      } catch {}

      // Email confirmation required — guide the user
      setSuccess(
        "Account created! A confirmation email was sent to " + cleanEmail +
        ". Please check your inbox (and spam folder). Once confirmed, you can log in."
      );
      setLoading(false);
    } catch (err: any) {
      setLoading(false);
      setSupabaseOffline(true);
      setError(
        "Unable to reach Supabase project (dpwsjbqfneywdqaejuwg.supabase.co). " +
        "Please check your internet connection or continue in Guest Developer Mode below."
      );
    }
  }

  /* pill button base style */
  const pillBtn: React.CSSProperties = {
    width: "100%", padding: "13px 20px", borderRadius: 50, border: "none",
    cursor: loading ? "not-allowed" : "pointer",
    background: "linear-gradient(135deg, #00d4aa 0%, #0099ff 50%, #7C4DFF 100%)",
    color: "#ffffff", fontWeight: 700, fontSize: 15,
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    boxShadow: "0 8px 28px rgba(0,200,150,0.35), 0 3px 12px rgba(124,77,255,0.2)",
    transition: "all 0.3s cubic-bezier(0.23,1,0.32,1)",
    opacity: loading ? 0.7 : 1,
  };

  return (
    <>
      <style>{`
        @keyframes lg-blob-a{0%,100%{transform:translate(0%,0%) scale(1);}25%{transform:translate(5%,-8%) scale(1.08);}50%{transform:translate(-6%,6%) scale(0.95);}75%{transform:translate(-4%,-4%) scale(1.05);}}
        @keyframes lg-blob-b{0%,100%{transform:translate(0%,0%) scale(1);}33%{transform:translate(-6%,7%) scale(1.1);}66%{transform:translate(8%,-5%) scale(0.93);}}
        @keyframes lg-blob-c{0%,100%{transform:translate(0%,0%) scale(1);}50%{transform:translate(4%,8%) scale(1.06);}}
        @keyframes lg-particle-float{0%{transform:translateY(0px);opacity:0;}8%{opacity:1;}92%{opacity:1;}100%{transform:translateY(-160px);opacity:0;}}
        @keyframes lg-reflection{0%,100%{opacity:0.4;}50%{opacity:0.7;}}
        .su-placeholder::placeholder{color:rgba(255,255,255,0.35);}
        .su-card-inner{scrollbar-width:none;-ms-overflow-style:none;}
        .su-card-inner::-webkit-scrollbar{display:none;}
        .su-pill-btn:hover:not(:disabled){transform:translateY(-2px) scale(1.015)!important;box-shadow:0 14px 48px rgba(0,200,150,0.45),0 6px 24px rgba(124,77,255,0.3)!important;}
      `}</style>

      <main style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        position: "relative", overflow: "hidden",
        fontFamily: "'Inter', system-ui, sans-serif", background: "#020a0e",
      }}>
        {/* Background blobs */}
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 120% 100% at 50% 0%, #001a0f 0%, #020a0e 40%, #05021a 70%, #000810 100%)" }} />
          <div style={{ position: "absolute", width: 700, height: 700, top: "-20%", left: "-15%", borderRadius: "50%", background: "radial-gradient(circle, rgba(0,200,130,0.22) 0%, transparent 70%)", filter: "blur(60px)", animation: "lg-blob-a 20s ease-in-out infinite" }} />
          <div style={{ position: "absolute", width: 600, height: 600, bottom: "-15%", right: "-10%", borderRadius: "50%", background: "radial-gradient(circle, rgba(0,180,255,0.18) 0%, transparent 70%)", filter: "blur(70px)", animation: "lg-blob-b 25s ease-in-out infinite" }} />
          <div style={{ position: "absolute", width: 500, height: 500, top: "40%", right: "20%", borderRadius: "50%", background: "radial-gradient(circle, rgba(124,77,255,0.16) 0%, transparent 70%)", filter: "blur(80px)", animation: "lg-blob-c 30s ease-in-out infinite" }} />
        </div>

        {/* Particles */}
        {PARTICLES.map((p, i) => (
          <Particle key={i} style={{ left: p.left, top: p.top, opacity: p.opacity, animationDuration: p.animationDuration, animationDelay: p.animationDelay }} />
        ))}

        {/* Card wrapper */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: "100%", maxWidth: 480, padding: "0 16px", position: "relative", zIndex: 10 }}
        >
          {/* Glass card */}
          <div
            className="aurora-border"
            style={{
              borderRadius: 28,
              background: "rgba(255,255,255,0.06)",
              backdropFilter: "blur(28px) saturate(180%)",
              WebkitBackdropFilter: "blur(28px) saturate(180%)",
              border: "1px solid rgba(255,255,255,0.13)",
              boxShadow: [
                "0 48px 96px rgba(0,0,0,0.55)",
                "0 0 80px rgba(0,200,150,0.07)",
                "inset 0 2px 0 rgba(255,255,255,0.12)",
                "inset 0 -1px 0 rgba(255,255,255,0.04)",
              ].join(", "),
              overflow: "hidden", position: "relative",
            }}
          >
            {/* Top reflection */}
            <div style={{ position: "absolute", top: 0, left: "8%", right: "8%", height: 1, background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)", animation: "lg-reflection 4s ease-in-out infinite", pointerEvents: "none", zIndex: 1 }} />
            <div style={{ position: "absolute", top: -40, left: -40, width: 200, height: 200, background: "radial-gradient(circle, rgba(0,255,180,0.08) 0%, transparent 65%)", pointerEvents: "none" }} />

            <div className="su-card-inner" style={{ padding: "28px 32px 28px", display: "flex", flexDirection: "column", alignItems: "center" }}>

              {/* Logo */}
              <div style={{ marginBottom: 10 }}>
                <LogoIcon size={44} />
              </div>

              {/* Heading */}
              <h1 style={{ fontSize: 22, fontWeight: 800, color: "#ffffff", letterSpacing: "-0.4px", marginBottom: 6, textAlign: "center" }}>
                Create an account
              </h1>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginBottom: 22, textAlign: "center" }}>
                Join AutoGenesis and build smarter.
              </p>

              {/* Error / Success banners */}
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: -8, height: 0 }}
                    style={{ width: "100%", marginBottom: 14, padding: "12px 14px", borderRadius: 14, fontSize: 13, color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.24)", lineHeight: 1.5 }}>
                    <div>{error}</div>
                    {showRecoveryActions && (
                      <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(239,68,68,0.2)", display: "flex", flexDirection: "column", gap: 8 }}>
                        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", fontWeight: 500 }}>
                          Account options for this email:
                        </div>
                        <button
                          type="button"
                          onClick={() => router.push(`/login?email=${encodeURIComponent(email.trim())}`)}
                          style={{
                            width: "100%",
                            padding: "8px 12px",
                            borderRadius: 8,
                            border: "1px solid rgba(0,200,150,0.4)",
                            background: "rgba(0,200,150,0.15)",
                            color: "#00C896",
                            fontWeight: 600,
                            fontSize: 12,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          👉 Go to Login with this Email
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={handleDirectPasswordReset}
                          style={{
                            width: "100%",
                            padding: "8px 12px",
                            borderRadius: 8,
                            border: "1px solid rgba(56,189,248,0.4)",
                            background: "rgba(56,189,248,0.12)",
                            color: "#38bdf8",
                            fontWeight: 600,
                            fontSize: 12,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "🔑 Send Password Reset Link"}
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={handleResendConfirmation}
                          style={{
                            width: "100%",
                            padding: "8px 12px",
                            borderRadius: 8,
                            border: "1px solid rgba(255,255,255,0.15)",
                            background: "rgba(255,255,255,0.06)",
                            color: "rgba(255,255,255,0.85)",
                            fontWeight: 600,
                            fontSize: 12,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          ✉️ Resend Confirmation Email
                        </button>
                      </div>
                    )}
                    {supabaseOffline && (
                      <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(239,68,68,0.2)", display: "flex", flexDirection: "column", gap: 8 }}>
                        <a
                          href="https://supabase.com/dashboard"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            color: "#38bdf8",
                            fontSize: 12,
                            textDecoration: "underline",
                            fontWeight: 600,
                          }}
                        >
                          <ExternalLink style={{ width: 13, height: 13 }} />
                          Open Supabase Dashboard to Unpause Project
                        </a>
                        <button
                          type="button"
                          onClick={handleGuestLogin}
                          style={{
                            width: "100%",
                            padding: "9px 14px",
                            borderRadius: 10,
                            border: "1px solid rgba(0,200,150,0.4)",
                            background: "rgba(0,200,150,0.15)",
                            color: "#00C896",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            transition: "all 0.2s ease",
                          }}
                        >
                          <Zap style={{ width: 14, height: 14 }} />
                          ⚡ Continue in Guest Developer Mode
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
                {success && (
                  <motion.div initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: -8, height: 0 }}
                    style={{ width: "100%", marginBottom: 14, padding: "10px 14px", borderRadius: 12, fontSize: 13, color: "#00C896", background: "rgba(0,200,150,0.07)", border: "1px solid rgba(0,200,150,0.18)", display: "flex", alignItems: "center", gap: 8 }}>
                    <CheckCircle2 style={{ width: 15, height: 15, flexShrink: 0 }} />
                    {success}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Form */}
              <form onSubmit={handleSignup} style={{ width: "100%" }}>

                {/* Full Name */}
                <div style={{ marginBottom: 10, position: "relative" }}>
                  <div style={{ position: "absolute", top: "50%", left: 14, transform: "translateY(-50%)", pointerEvents: "none", color: "rgba(255,255,255,0.3)", zIndex: 1 }}>
                    <User style={{ width: 16, height: 16 }} />
                  </div>
                  <GlassInput
                    id="signup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    className="su-placeholder"
                    autoComplete="name"
                    style={{ paddingLeft: 42 }}
                  />
                </div>

                {/* Email */}
                <div style={{ marginBottom: 10, position: "relative" }}>
                  <div style={{ position: "absolute", top: "50%", left: 14, transform: "translateY(-50%)", pointerEvents: "none", color: "rgba(255,255,255,0.3)", zIndex: 1 }}>
                    <Mail style={{ width: 16, height: 16 }} />
                  </div>
                  <GlassInput
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="su-placeholder"
                    autoComplete="email"
                    style={{ paddingLeft: 42 }}
                  />
                </div>

                {/* Password */}
                <div style={{ marginBottom: 10 }}>
                  <PasswordInput
                    id="signup-password"
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 chars)"
                    autoComplete="new-password"
                  />
                </div>

                {/* Confirm Password */}
                <div style={{ marginBottom: 18 }}>
                  <PasswordInput
                    id="signup-confirm-password"
                    label="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm Password"
                    autoComplete="new-password"
                  />
                  {/* Live match indicator */}
                  {confirmPassword.length > 0 && (
                    <div style={{ marginTop: 6, fontSize: 12, display: "flex", alignItems: "center", gap: 5,
                      color: password === confirmPassword ? "#00C896" : "#fca5a5" }}>
                      {password === confirmPassword
                        ? <><CheckCircle2 style={{ width: 13, height: 13 }} /> Passwords match</>
                        : <>✕ Passwords do not match</>
                      }
                    </div>
                  )}
                </div>

                {/* Submit */}
                <button
                  id="signup-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="su-pill-btn"
                  style={pillBtn}
                >
                  {loading ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <svg style={{ width: 18, height: 18, animation: "spin 1s linear infinite" }} viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4" strokeDashoffset="10" />
                      </svg>
                      Creating Account...
                    </span>
                  ) : (
                    <>Create Account <ArrowRight style={{ width: 17, height: 17 }} /></>
                  )}
                </button>
              </form>

              {/* Sign in link */}
              <div style={{ marginTop: 18, textAlign: "center" }}>
                <Link
                  href="/login"
                  style={{ fontSize: 13, color: "rgba(255,255,255,0.42)", textDecoration: "none", transition: "color 0.2s" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.42)"; }}
                >
                  Already have an account?{" "}
                  <span style={{ color: "#00C896", fontWeight: 600 }}>Sign in</span>
                </Link>
              </div>

              {/* Guest bypass */}
              <div style={{ marginTop: 12, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "rgba(255,255,255,0.4)",
                    fontSize: 12,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    textDecoration: "underline",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#00C896"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)"; }}
                >
                  <Zap style={{ width: 12, height: 12, color: "#00C896" }} />
                  <span>Or continue as Guest Developer (Offline Mode)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Terms */}
          <p style={{ textAlign: "center", fontSize: 12, marginTop: 16, padding: "0 16px", color: "rgba(255,255,255,0.28)", lineHeight: 1.6 }}>
            By signing up you agree to AutoGenesis&apos;s{" "}
            <Link href="/terms" style={{ color: "rgba(255,255,255,0.5)", textDecoration: "underline" }}>Terms</Link>
            {" "}and{" "}
            <Link href="/privacy" style={{ color: "rgba(255,255,255,0.5)", textDecoration: "underline" }}>Privacy Policy</Link>.
          </p>
        </motion.div>
      </main>
    </>
  );
}