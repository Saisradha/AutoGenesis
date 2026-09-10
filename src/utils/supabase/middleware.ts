import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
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

  // Check for guest developer session
  const guestCookie = request.cookies.get("autogenesis_guest_session")?.value;
  const isGuest = guestCookie === "true";

  let user = null;
  try {
    // Refresh auth session safely
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
  } catch {
    // Supabase project may be paused or unreachable via DNS
    user = null;
  }

  // Routes that require authentication
  const protectedRoutes = ["/dashboard", "/workspace"];

  const isProtected = protectedRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  // Redirect unauthenticated users unless in guest mode
  if (isProtected && !user && !isGuest) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect logged-in users away from auth pages
  const authRoutes = ["/login", "/signup"];

  const isAuthRoute = authRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  if (isAuthRoute && user) {
    const nextParam = request.nextUrl.searchParams.get("next");
    const destination = new URL(
      nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
        ? nextParam
        : "/dashboard",
      request.url
    );
    const prompt = request.nextUrl.searchParams.get("prompt");
    if (prompt) destination.searchParams.set("prompt", prompt);
    return NextResponse.redirect(destination);
  }

  return supabaseResponse;
}