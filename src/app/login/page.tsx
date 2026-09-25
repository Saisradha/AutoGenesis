"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Smartphone, X, ArrowRight, Loader2, ArrowLeft, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useMemo, Suspense } from "react";
import { createClient } from "@/utils/supabase/client";
import { LogoIcon } from "@/components/Logo";
import { logSafeAuthDiagnostic, classifyAuthError } from "@/lib/authErrorMapper";
import { trackLogin, identifyUser } from "@/lib/analytics";
import { captureAuthError } from "@/lib/sentry";

type AuthView = "main" | "other" | "phone" | "otp";

/* ─── Floating particle component ─── */
function Particle({ style }: { style: React.CSSProperties }) {
  return (
    <div
      className="absolute rounded-full pointer-events-none"
      style={{
        width: 3,
        height: 3,
        background: "rgba(0,200,150,0.6)",
        boxShadow: "0 0 6px rgba(0,200,150,0.8)",
        animation: "lg-particle-float linear infinite",
        ...style,
      }}
    />
  );
}

/* ─── Google SVG icon ─── */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 flex-shrink-0">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

/* ─── GitHub SVG icon ─── */
function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 flex-shrink-0 text-white">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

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
  id, value, onChange, placeholder, autoComplete,
}: {
  id: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string; autoComplete?: string;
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
        placeholder={placeholder ?? "Password"}
        className="lg-input-placeholder"
        autoComplete={autoComplete ?? "current-password"}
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
          color: "rgba(255,255,255,0.38)", padding: 4, display: "flex",
          alignItems: "center", transition: "color 0.2s",
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.38)"; }}
      >
        {show ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
      </button>
    </div>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => {
    return typeof window !== "undefined" ? createClient() : (null as unknown as ReturnType<typeof createClient>);
  }, []);

  const [view, setView] = useState<AuthView>("main");
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(null);
  const [manualLoading, setManualLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(() => {
    if (searchParams.get("reset") === "success") {
      return "Your password has been reset successfully! You can now log in.";
    }
    if (searchParams.get("verified") === "true") {
      return "Your email address has been verified! You can now log in.";
    }
    return null;
  });

  const pendingPrompt = searchParams.get("prompt");
  const nextParam = searchParams.get("next");
  const dashboardDestination =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : pendingPrompt
      ? `/dashboard?prompt=${encodeURIComponent(pendingPrompt)}`
      : "/dashboard";

  /* Clear legacy guest developer session */
  const clearGuestSession = () => {
    document.cookie = "autogenesis_guest_session=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    try {
      localStorage.removeItem("autogenesis_guest_session");
    } catch {}
  };

  /* Stable particle positions */
  const particles = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 37 + 5) % 100}%`,
        top: `${(i * 53 + 10) % 100}%`,
        animationDuration: `${8 + (i % 7) * 2.5}s`,
        animationDelay: `${-(i * 1.3)}s`,
        opacity: 0.3 + (i % 5) * 0.12,
        width: i % 3 === 0 ? 4 : i % 3 === 1 ? 2.5 : 3,
      })),
    []
  );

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

  // Handle any callback errors safely in logs without polluting the login UI
  useEffect(() => {
    const errParam = searchParams.get("error");
    const errDesc = searchParams.get("error_description");
    if (errParam || errDesc) {
      logSafeAuthDiagnostic({
        operation: "signInWithOAuth",
        success: false,
        code: errParam || undefined,
        message: errDesc || errParam || undefined,
      });
      // Quietly clean up the query params
      router.replace("/login");
    }
  }, [searchParams, router]);

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthLoading || manualLoading) return;
    setOauthLoading(provider);
    setError(null);

    if (!supabase) {
      setOauthLoading(null);
      setError("Authentication service is not initialized. Please check connection.");
      return;
    }

    try {
      clearGuestSession();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(dashboardDestination)}`,
        },
      });

      if (error) {
        setOauthLoading(null);
        logSafeAuthDiagnostic({
          operation: "signInWithOAuth",
          success: false,
          code: error.status ? String(error.status) : undefined,
          message: error.message,
        });
        captureAuthError(error, { operation: "signInWithOAuth", provider, statusCode: error.status });
        setError("Sign-in failed. Please try again.");
        return;
      }

      if (data?.url) {
        // Note: actual login tracking happens in auth/callback after session creation
        window.location.href = data.url;
      } else {
        setOauthLoading(null);
      }
    } catch (err: any) {
      setOauthLoading(null);
      logSafeAuthDiagnostic({
        operation: "signInWithOAuth",
        success: false,
        message: err instanceof Error ? err.message : String(err),
      });
      captureAuthError(err, { operation: "signInWithOAuth", provider });
      setError("Unable to connect to authentication service. Please try again.");
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setManualLoading(true);
    setError(null);
    setSuccess(null);

    if (!supabase) {
      setManualLoading(false);
      setError("Authentication service is not initialized.");
      return;
    }

    try {
      clearGuestSession();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      logSafeAuthDiagnostic({
        operation: "signInWithPassword",
        success: !error && !!data?.session,
        status: error?.status,
        code: error?.code,
        message: error?.message,
        hasUser: !!data?.user,
        hasSession: !!data?.session,
      });

      if (error) {
        setManualLoading(false);
        const classified = classifyAuthError(error);
        setError(classified.userMessage || "Invalid email or password. Please try again.");
        return;
      }

      if (data?.session) {
        // Track successful login and identify user (by stable ID only)
        trackLogin("email");
        if (data.session.user?.id) {
          identifyUser(data.session.user.id);
        }
        window.location.href = dashboardDestination;
      } else {
        router.push(dashboardDestination);
      }
    } catch (err: any) {
      setManualLoading(false);
      logSafeAuthDiagnostic({
        operation: "signInWithPassword",
        success: false,
        message: err instanceof Error ? err.message : String(err),
      });
      // Capture unexpected auth errors in Sentry (not validation errors)
      captureAuthError(err, { operation: "signInWithPassword", provider: "email" });
      setError("Sign-in failed. Please try again.");
    }
  };

  const sanitizePhone = (raw: string): string => {
    const cleaned = raw.replace(/[^\d+]/g, "");
    return cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
  };

  const handlePhoneSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = sanitizePhone(phone);
    if (!/^\+[1-9]\d{6,14}$/.test(formatted)) {
      setError("Please enter a valid phone number with country code (e.g. +15551234567).");
      return;
    }

    setManualLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: formatted });
      setManualLoading(false);
      if (error) {
        setError(error.message || "Failed to send verification code. Please try again.");
        return;
      }
      setSuccess(`Verification code sent to ${formatted}!`);
      setView("otp");
    } catch (err: any) {
      setManualLoading(false);
      setError("Failed to send verification code. Please try again.");
    }
  };

  const handleOtpVerify = async () => {
    const code = otp.join("").trim();
    if (code.length !== 6) {
      setError("Please enter all 6 digits of the verification code.");
      return;
    }
    const formatted = sanitizePhone(phone);
    setManualLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.verifyOtp({ phone: formatted, token: code, type: "sms" });
      setManualLoading(false);
      if (error) {
        setError("Invalid or expired code. Please try again.");
        return;
      }
      clearGuestSession();
      window.location.href = dashboardDestination;
    } catch (err: any) {
      setManualLoading(false);
      setError("Verification failed. Please try again.");
    }
  };

  const handleOtpInput = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) document.getElementById(`otp-${index + 1}`)?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  /* ── Pill button style ── */
  const pillBtn: React.CSSProperties = {
    width: "100%",
    padding: "13px 20px",
    borderRadius: 12,
    border: "none",
    cursor: manualLoading ? "not-allowed" : "pointer",
    background: "linear-gradient(135deg, #00d4aa 0%, #0099ff 50%, #7C4DFF 100%)",
    color: "#ffffff",
    fontWeight: 600,
    fontSize: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    boxShadow: "0 8px 24px rgba(0,200,150,0.3), 0 2px 8px rgba(124,77,255,0.2)",
    transition: "all 0.25s ease",
    opacity: manualLoading ? 0.7 : 1,
  };

  /* ── OAuth Button shared style ── */
  const oauthBtnStyle: React.CSSProperties = {
    width: "100%",
    height: 48,
    borderRadius: 12,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.14)",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 600,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    cursor: oauthLoading || manualLoading ? "not-allowed" : "pointer",
    transition: "all 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
    position: "relative",
    overflow: "hidden",
    boxShadow: "0 2px 10px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.1)",
  };

  return (
    <>
      <style>{`
        @keyframes lg-blob-a {
          0%,100%{transform:translate(0%,0%) scale(1);}
          25%{transform:translate(5%,-8%) scale(1.08);}
          50%{transform:translate(-6%,6%) scale(0.95);}
          75%{transform:translate(-4%,-4%) scale(1.05);}
        }
        @keyframes lg-blob-b {
          0%,100%{transform:translate(0%,0%) scale(1);}
          33%{transform:translate(-6%,7%) scale(1.1);}
          66%{transform:translate(8%,-5%) scale(0.93);}
        }
        @keyframes lg-blob-c {
          0%,100%{transform:translate(0%,0%) scale(1);}
          50%{transform:translate(4%,8%) scale(1.06);}
        }
        @keyframes lg-particle-float {
          0%{transform:translateY(0px) translateX(0px);opacity:0;}
          8%{opacity:1;}92%{opacity:1;}
          100%{transform:translateY(-180px) translateX(20px);opacity:0;}
        }
        @keyframes lg-reflection {
          0%,100%{opacity:0.4;}50%{opacity:0.7;}
        }

        .lg-input-placeholder::placeholder{color:rgba(255,255,255,0.35);}
        .lg-card-inner{scrollbar-width:none;-ms-overflow-style:none;}
        .lg-card-inner::-webkit-scrollbar{display:none;}

        .oauth-btn:hover:not(:disabled) {
          background: rgba(255,255,255,0.11) !important;
          border-color: rgba(255,255,255,0.26) !important;
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.2) !important;
        }
        .oauth-btn:active:not(:disabled) {
          transform: translateY(0);
        }

        .lg-otp-digit{
          width:44px;height:52px;text-align:center;font-size:18px;font-weight:700;
          color:#ffffff;outline:none;
          background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);
          border-radius:10px;transition:all 0.22s ease;
          box-shadow:inset 0 1px 0 rgba(255,255,255,0.08);
        }
        .lg-otp-digit:focus{
          border-color:rgba(0,200,150,0.5);
          box-shadow:0 0 0 3px rgba(0,200,150,0.15),inset 0 1px 0 rgba(255,255,255,0.08);
        }

        .lg-pill-btn:hover:not(:disabled){
          transform:translateY(-1px);
          box-shadow:0 12px 32px rgba(0,200,150,0.4),0 4px 16px rgba(124,77,255,0.25);
        }
        .lg-pill-btn:active:not(:disabled){
          transform:translateY(0);
        }
      `}</style>

      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
          fontFamily: "'Inter', system-ui, sans-serif",
          background: "#020a0e",
          padding: "24px 16px",
        }}
      >
        {/* ── Background blobs ── */}
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "radial-gradient(ellipse 120% 100% at 50% 0%, #001a0f 0%, #020a0e 40%, #05021a 70%, #000810 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 700,
              height: 700,
              top: "-20%",
              left: "-15%",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(0,200,130,0.22) 0%, rgba(0,200,130,0.05) 50%, transparent 70%)",
              filter: "blur(60px)",
              animation: "lg-blob-a 20s ease-in-out infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 600,
              height: 600,
              bottom: "-15%",
              right: "-10%",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(0,180,255,0.18) 0%, rgba(0,180,255,0.04) 55%, transparent 70%)",
              filter: "blur(70px)",
              animation: "lg-blob-b 25s ease-in-out infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 500,
              height: 500,
              top: "40%",
              right: "20%",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(124,77,255,0.16) 0%, rgba(124,77,255,0.04) 55%, transparent 70%)",
              filter: "blur(80px)",
              animation: "lg-blob-c 30s ease-in-out infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
              opacity: 0.03,
              mixBlendMode: "overlay",
            }}
          />
        </div>

        {/* ── Floating particles ── */}
        {particles.map((p, i) => (
          <Particle
            key={i}
            style={{
              left: p.left,
              top: p.top,
              width: p.width,
              height: p.width,
              opacity: p.opacity,
              animationDuration: p.animationDuration,
              animationDelay: p.animationDelay,
            }}
          />
        ))}

        {/* ── Close button ── */}
        <button
          onClick={() => router.push("/")}
          aria-label="Close"
          style={{
            position: "absolute",
            top: 24,
            right: 24,
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.06)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: "1px solid rgba(255,255,255,0.10)",
            color: "rgba(255,255,255,0.5)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 20,
            transition: "all 0.22s ease",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.12)";
            (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.9)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
            (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)";
          }}
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Card container ── */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: "100%", maxWidth: 440, position: "relative", zIndex: 10 }}
        >
          {/* Glass Card */}
          <div
            style={{
              borderRadius: 24,
              background: "rgba(10, 16, 26, 0.72)",
              backdropFilter: "blur(28px) saturate(180%)",
              WebkitBackdropFilter: "blur(28px) saturate(180%)",
              border: "1px solid rgba(255,255,255,0.13)",
              boxShadow: [
                "0 32px 80px rgba(0,0,0,0.6)",
                "0 0 0 1px rgba(255,255,255,0.05)",
                "0 0 60px rgba(0,200,150,0.06)",
                "inset 0 1px 0 rgba(255,255,255,0.14)",
              ].join(", "),
              overflow: "hidden",
              position: "relative",
              padding: "36px 32px",
            }}
          >
            {/* Top-edge ambient glow line */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: "10%",
                right: "10%",
                height: 1,
                background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)",
                animation: "lg-reflection 4s ease-in-out infinite",
                pointerEvents: "none",
              }}
            />

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
              {/* Logo */}
              <div style={{ marginBottom: 14 }}>
                <LogoIcon size={46} />
              </div>

              {/* Title */}
              <h1
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: "#ffffff",
                  letterSpacing: "-0.4px",
                  marginBottom: 20,
                  textAlign: "center",
                }}
              >
                Log in or sign up
              </h1>

              {/* Compact Error Alert */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    style={{
                      width: "100%",
                      marginBottom: 16,
                      padding: "10px 14px",
                      borderRadius: 12,
                      fontSize: 13,
                      color: "#fca5a5",
                      background: "rgba(239,68,68,0.1)",
                      border: "1px solid rgba(239,68,68,0.24)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      lineHeight: 1.4,
                    }}
                  >
                    <span style={{ flex: 1 }}>{error}</span>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      aria-label="Dismiss error"
                      style={{
                        background: "none",
                        border: "none",
                        color: "rgba(255,255,255,0.45)",
                        cursor: "pointer",
                        padding: 2,
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                )}
                {success && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    style={{
                      width: "100%",
                      marginBottom: 16,
                      padding: "10px 14px",
                      borderRadius: 12,
                      fontSize: 13,
                      color: "#00C896",
                      background: "rgba(0,200,150,0.08)",
                      border: "1px solid rgba(0,200,150,0.2)",
                      textAlign: "center",
                    }}
                  >
                    {success}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* View Transitions */}
              <AnimatePresence mode="wait">
                {/* ══════════════ 1. PRIMARY VIEW (DEFAULT) ══════════════ */}
                {view === "main" && (
                  <motion.div
                    key="main"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24 }}
                    style={{ width: "100%", display: "flex", flexDirection: "column", gap: 12 }}
                  >
                    {/* Continue with Google */}
                    <button
                      id="login-google-btn"
                      type="button"
                      onClick={() => handleOAuth("google")}
                      disabled={!!oauthLoading || manualLoading}
                      className="oauth-btn"
                      style={oauthBtnStyle}
                      aria-label="Continue with Google"
                    >
                      {oauthLoading === "google" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                          <span>Connecting to Google...</span>
                        </>
                      ) : (
                        <>
                          <GoogleIcon />
                          <span>Continue with Google</span>
                        </>
                      )}
                    </button>

                    {/* Continue with GitHub */}
                    <button
                      id="login-github-btn"
                      type="button"
                      onClick={() => handleOAuth("github")}
                      disabled={!!oauthLoading || manualLoading}
                      className="oauth-btn"
                      style={oauthBtnStyle}
                      aria-label="Continue with GitHub"
                    >
                      {oauthLoading === "github" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                          <span>Connecting to GitHub...</span>
                        </>
                      ) : (
                        <>
                          <GitHubIcon />
                          <span>Continue with GitHub</span>
                        </>
                      )}
                    </button>

                    {/* Show other options toggle */}
                    <div style={{ marginTop: 8, display: "flex", justifyContent: "center" }}>
                      <button
                        id="show-other-options-btn"
                        type="button"
                        onClick={() => {
                          setView("other");
                          setError(null);
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "rgba(255,255,255,0.55)",
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: "pointer",
                          padding: "8px 16px",
                          borderRadius: 8,
                          transition: "all 0.2s ease",
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.color = "#ffffff";
                          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.55)";
                          (e.currentTarget as HTMLElement).style.background = "transparent";
                        }}
                      >
                        Show other options
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* ══════════════ 2. OTHER OPTIONS VIEW (MANUAL LOGIN) ══════════════ */}
                {view === "other" && (
                  <motion.div
                    key="other"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24 }}
                    style={{ width: "100%" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                      <h2 style={{ fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
                        Other sign-in options
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setView("main");
                          setError(null);
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: "rgba(255,255,255,0.45)",
                          fontSize: 12,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 8px",
                          borderRadius: 6,
                          transition: "color 0.2s",
                        }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ffffff"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back
                      </button>
                    </div>

                    <form onSubmit={handleEmailLogin} style={{ width: "100%" }}>
                      {/* Email field */}
                      <div style={{ marginBottom: 12 }}>
                        <label
                          htmlFor="login-email"
                          style={{ display: "block", fontSize: 12, fontWeight: 500, color: "rgba(255,255,255,0.6)", marginBottom: 6 }}
                        >
                          Email
                        </label>
                        <GlassInput
                          id="login-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="name@example.com"
                          className="lg-input-placeholder"
                          autoComplete="email"
                        />
                      </div>

                      {/* Password field */}
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <label
                            htmlFor="login-password"
                            style={{ fontSize: 12, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}
                          >
                            Password
                          </label>
                          <Link
                            href={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`}
                            style={{
                              fontSize: 12,
                              color: "#00C896",
                              textDecoration: "none",
                              fontWeight: 500,
                              transition: "opacity 0.2s",
                            }}
                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.8"; }}
                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                          >
                            Forgot Password?
                          </Link>
                        </div>
                        <PasswordInput
                          id="login-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="Your password"
                          autoComplete="current-password"
                        />
                      </div>

                      {/* Submit button */}
                      <button
                        id="login-submit-btn"
                        type="submit"
                        disabled={manualLoading}
                        className="lg-pill-btn"
                        style={{ ...pillBtn, marginTop: 14 }}
                      >
                        {manualLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <span>Login</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </form>

                    {/* Secondary Phone Entry */}
                    <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.08)", textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setView("phone");
                          setError(null);
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "rgba(255,255,255,0.5)",
                          fontSize: 12,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "6px 12px",
                          borderRadius: 8,
                          transition: "all 0.2s",
                        }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.color = "#ffffff";
                          (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)";
                          (e.currentTarget as HTMLElement).style.background = "transparent";
                        }}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Sign in with Phone SMS</span>
                      </button>
                    </div>

                    {/* Back to main sign-in options */}
                    <div style={{ marginTop: 10, textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setView("main");
                          setError(null);
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "rgba(255,255,255,0.4)",
                          fontSize: 12,
                          cursor: "pointer",
                          textDecoration: "underline",
                          transition: "color 0.2s",
                        }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#00C896"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)"; }}
                      >
                        Back to main sign-in options
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* ══════════════ 3. PHONE VIEW ══════════════ */}
                {view === "phone" && (
                  <motion.div
                    key="phone"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24 }}
                    style={{ width: "100%" }}
                  >
                    <button
                      onClick={() => { setView("other"); setError(null); }}
                      style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "rgba(255,255,255,0.45)", background: "none", border: "none", cursor: "pointer", marginBottom: 14, padding: 0 }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ffffff"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>
                    <h2 style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginBottom: 6 }}>Phone sign-in</h2>
                    <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", marginBottom: 16 }}>
                      We&apos;ll send a 6-digit verification code via SMS.
                    </p>
                    <form onSubmit={handlePhoneSend} style={{ width: "100%" }}>
                      <div style={{ position: "relative", marginBottom: 14 }}>
                        <GlassInput
                          id="phone-input"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 (555) 123-4567"
                          className="lg-input-placeholder"
                        />
                      </div>
                      <button type="submit" disabled={manualLoading} className="lg-pill-btn" style={pillBtn}>
                        {manualLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>Send Code</span><ArrowRight className="w-4 h-4" /></>}
                      </button>
                    </form>
                  </motion.div>
                )}

                {/* ══════════════ 4. OTP VIEW ══════════════ */}
                {view === "otp" && (
                  <motion.div
                    key="otp"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.24 }}
                    style={{ width: "100%" }}
                  >
                    <button
                      onClick={() => { setView("phone"); setError(null); setOtp(["", "", "", "", "", ""]); }}
                      style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "rgba(255,255,255,0.45)", background: "none", border: "none", cursor: "pointer", marginBottom: 14, padding: 0 }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ffffff"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>
                    <div style={{ width: 44, height: 44, borderRadius: 12, margin: "0 auto 12px", background: "rgba(0,200,150,0.08)", border: "1px solid rgba(0,200,150,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <ShieldCheck className="w-5 h-5 text-[#00C896]" />
                    </div>
                    <h2 style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginBottom: 6, textAlign: "center" }}>Verify Code</h2>
                    <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", marginBottom: 18, textAlign: "center" }}>
                      Enter the 6-digit code sent to <span style={{ color: "#ffffff", fontWeight: 600 }}>{phone}</span>
                    </p>
                    <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 18 }}>
                      {otp.map((digit, i) => (
                        <input
                          key={i}
                          id={`otp-${i}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpInput(i, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(i, e)}
                          className="lg-otp-digit"
                        />
                      ))}
                    </div>
                    <button
                      id="otp-verify-btn"
                      onClick={handleOtpVerify}
                      disabled={manualLoading || otp.join("").length !== 6}
                      className="lg-pill-btn"
                      style={{ ...pillBtn, marginBottom: 12, opacity: (manualLoading || otp.join("").length !== 6) ? 0.5 : 1 }}
                    >
                      {manualLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>Verify &amp; Sign In</span><ArrowRight className="w-4 h-4" /></>}
                    </button>
                    <button
                      onClick={handlePhoneSend}
                      disabled={manualLoading}
                      style={{ width: "100%", background: "none", border: "none", fontSize: 12, color: "rgba(255,255,255,0.4)", cursor: "pointer", padding: "4px 0" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)"; }}
                    >
                      Didn&apos;t receive code? Resend
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Bottom Sign-up Link */}
              <div style={{ marginTop: 24, textAlign: "center" }}>
                <Link
                  href="/signup"
                  style={{
                    fontSize: 13,
                    color: "rgba(255,255,255,0.45)",
                    textDecoration: "none",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.85)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
                >
                  Don&apos;t have an account?{" "}
                  <span style={{ color: "#00C896", fontWeight: 600 }}>Sign Up</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Terms and Privacy Footer */}
          <p
            style={{
              textAlign: "center",
              fontSize: 12,
              marginTop: 18,
              padding: "0 16px",
              color: "rgba(255,255,255,0.28)",
              lineHeight: 1.6,
            }}
          >
            By continuing, you agree to AutoGenesis&apos;s{" "}
            <Link href="/terms" style={{ color: "rgba(255,255,255,0.5)", textDecoration: "underline" }}>
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" style={{ color: "rgba(255,255,255,0.5)", textDecoration: "underline" }}>
              Privacy Policy
            </Link>.
          </p>
        </motion.div>
      </main>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#020a0e" }} />}>
      <LoginContent />
    </Suspense>
  );
}
