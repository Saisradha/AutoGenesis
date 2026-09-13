"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { User, Session } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { logSafeAuthDiagnostic, classifyAuthError } from "@/lib/authErrorMapper";

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isGuest: boolean;
  error: string | null;
}

export function useAuth() {
  const supabase = useMemo(() => {
    return typeof window !== "undefined" ? createClient() : (null as unknown as ReturnType<typeof createClient>);
  }, []);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    if (typeof document === "undefined") return false;
    const cookieGuest = document.cookie.includes("autogenesis_guest_session=true");
    const localGuest = typeof localStorage !== "undefined" && localStorage.getItem("autogenesis_guest_session") === "true";
    return cookieGuest || localGuest;
  });
  const [error, setError] = useState<string | null>(null);

  const checkGuestMode = useCallback(() => {
    if (typeof document === "undefined") return false;
    const cookieGuest = document.cookie.includes("autogenesis_guest_session=true");
    const localGuest = typeof localStorage !== "undefined" && localStorage.getItem("autogenesis_guest_session") === "true";
    const guestActive = cookieGuest || localGuest;
    setIsGuest(guestActive);
    return guestActive;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    async function loadInitialSession() {
      try {
        const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr) {
          console.warn("[useAuth] Initial session check warning:", sessionErr.message);
        }
        if (mounted) {
          setSession(sessionData?.session ?? null);
          setUser(sessionData?.session?.user ?? null);
          setLoading(false);
        }
      } catch {
        if (mounted) {
          setSession(null);
          setUser(null);
          setLoading(false);
        }
      }
    }

    loadInitialSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event: any, currentSession: any) => {
        if (!mounted) return;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        setLoading(false);
        checkGuestMode();
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase, checkGuestMode]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setError(null);
      setLoading(true);
      try {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        logSafeAuthDiagnostic({
          operation: "signInWithPassword",
          success: !signInErr && !!data?.session,
          status: signInErr?.status,
          code: signInErr?.code,
          message: signInErr?.message,
          hasUser: !!data?.user,
          hasSession: !!data?.session,
          isEmailConfirmed: !!data?.user?.email_confirmed_at,
        });

        setLoading(false);
        if (signInErr) {
          const classified = classifyAuthError(signInErr);
          setError(classified.userMessage);
          return { data: null, error: signInErr };
        }
        setUser(data.user);
        setSession(data.session);
        return { data, error: null };
      } catch (err: unknown) {
        setLoading(false);
        const classified = classifyAuthError(err);
        setError(classified.userMessage);
        return { data: null, error: err };
      }
    },
    [supabase]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setError(null);
      setLoading(true);
      try {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: fullName ? { data: { full_name: fullName.trim() } } : undefined,
        });

        logSafeAuthDiagnostic({
          operation: "signUp",
          success: !signUpErr && !!data?.user,
          status: signUpErr?.status,
          code: signUpErr?.code,
          message: signUpErr?.message,
          hasUser: !!data?.user,
          hasSession: !!data?.session,
          isEmailConfirmed: !!data?.user?.email_confirmed_at,
        });

        setLoading(false);
        if (signUpErr) {
          const classified = classifyAuthError(signUpErr);
          setError(classified.userMessage);
          return { data: null, error: signUpErr };
        }
        if (data.session) {
          setUser(data.user);
          setSession(data.session);
        }
        return { data, error: null };
      } catch (err: unknown) {
        setLoading(false);
        const classified = classifyAuthError(err);
        setError(classified.userMessage);
        return { data: null, error: err };
      }
    },
    [supabase]
  );

  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      if (typeof document !== "undefined") {
        document.cookie = "autogenesis_guest_session=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        try {
          localStorage.removeItem("autogenesis_guest_session");
        } catch {}
      }
      setUser(null);
      setSession(null);
      setIsGuest(false);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [supabase]);

  const resetPassword = useCallback(
    async (email: string) => {
      setError(null);
      try {
        const redirectUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/reset-password`
            : undefined;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          redirectUrl ? { redirectTo: redirectUrl } : undefined
        );
        if (resetErr) {
          setError(resetErr.message);
          return { success: false, error: resetErr };
        }
        return { success: true, error: null };
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : "Failed to send reset email";
        setError(errMsg);
        return { success: false, error: err };
      }
    },
    [supabase]
  );

  const resendVerification = useCallback(
    async (email: string) => {
      setError(null);
      try {
        const { error: resendErr } = await supabase.auth.resend({
          type: "signup",
          email: email.trim().toLowerCase(),
        });
        if (resendErr) {
          setError(resendErr.message);
          return { success: false, error: resendErr };
        }
        return { success: true, error: null };
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : "Failed to resend confirmation email";
        setError(errMsg);
        return { success: false, error: err };
      }
    },
    [supabase]
  );

  return {
    user,
    session,
    loading,
    isGuest,
    error,
    signIn,
    signUp,
    signOut,
    resetPassword,
    resendVerification,
    checkGuestMode,
    supabase,
  };
}
