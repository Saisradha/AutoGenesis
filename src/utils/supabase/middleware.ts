import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Check for guest developer session
  const guestCookie = request.cookies.get("autogenesis_guest_session")?.value;
  const isGuest = guestCookie === "true";
  const pathname = request.nextUrl.pathname.replace(/\/+$/, "").toLowerCase();
  const serviceRequest = (pathname.startsWith("/api/") || pathname.startsWith("/workspaces/")) &&
    !["/api/health", "/api/auth/diagnostic"].includes(pathname);
  const deny = (status: number, error: string) => NextResponse.json({ error }, {
    status, headers: { "Cache-Control": "private, no-store" },
  });

  // Routes that require authentication
  const protectedRoutes = ["/dashboard", "/workspace"];

  const isProtected = protectedRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  if (!supabaseUrl || !supabaseAnonKey) {
    if (serviceRequest) return deny(503, "Workspace authorization is unavailable.");
    // If Supabase environment variables are missing on the hosting platform,
    // prevent crashing public routes (such as /) with a 500 error.
    if (isProtected && !isGuest) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
      loginUrl.searchParams.set("error", "missing_supabase_credentials");
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  let user = null;
  try {
    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );

            supabaseResponse = NextResponse.next({
              request,
            });

            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    // Refresh auth session safely
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
    if (serviceRequest) {
      if (!user || user.is_anonymous) return deny(401, "Sign in required.");
      const ids: unknown[] = request.nextUrl.searchParams.getAll("projectId");
      if (pathname.startsWith("/workspaces/")) ids.push(pathname.split("/")[2]);
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && request.body !== null) {
        let body;
        try { body = await request.clone().json(); }
        catch { return deny(400, "Expected a JSON request body."); }
        if (body?.projectId !== undefined) ids.push(body.projectId);
      }
      if (ids.length) {
        const id = ids[0];
        if (typeof id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
          || ids.some(value => value !== id)) return deny(403, "Workspace access denied.");
        const { data: project, error } = await supabase.from("projects").select("id")
          .eq("id", id).eq("user_id", user.id).maybeSingle();
        if (error) return deny(503, "Workspace authorization is unavailable.");
        if (!project) return deny(403, "Workspace access denied.");
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return deny(401, "Sign in required.");
      const headers = new Headers(request.headers);
      headers.set("X-Autogenesis-Access-Token", session.access_token);
      const forwarded = NextResponse.next({ request: { headers } });
      for (const cookie of supabaseResponse.cookies.getAll()) forwarded.cookies.set(cookie);
      return forwarded;
    }
  } catch (err) {
    if (serviceRequest) return deny(503, "Workspace authorization is unavailable.");
    // Supabase project may be paused, unreachable via DNS, or credentials invalid
    console.error("[Middleware] Supabase session error:", err);
    user = null;
  }

  // Redirect unauthenticated users unless in guest mode
  if (isProtected && !user && !isGuest) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect logged-in users away from auth pages
  const authRoutes = ["/login", "/signup", "/forgot-password"];

  const isAuthRoute = authRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  if (isAuthRoute && user) {
    const nextParam = request.nextUrl.searchParams.get("next");
    const isTargetAuthRoute = nextParam && authRoutes.some((route) => nextParam.startsWith(route));
    const targetPath =
      nextParam &&
      nextParam.startsWith("/") &&
      !nextParam.startsWith("//") &&
      !isTargetAuthRoute
        ? nextParam
        : "/dashboard";
    const destination = new URL(targetPath, request.url);
    const prompt = request.nextUrl.searchParams.get("prompt");
    if (prompt) destination.searchParams.set("prompt", prompt);
    return NextResponse.redirect(destination);
  }

  return supabaseResponse;
}
