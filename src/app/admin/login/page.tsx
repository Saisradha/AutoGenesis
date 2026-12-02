import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

async function signIn(form: FormData) {
  "use server";
  const client = await createClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error || !data.user) redirect("/admin/login?denied=1");
  if (data.user.is_anonymous || data.user.app_metadata.role !== "admin") {
    await client.auth.signOut({ scope: "local" });
    redirect("/admin/login?denied=1");
  }
  redirect("/admin/dashboard");
}

export default async function AdminLogin({ searchParams }: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const { denied } = await searchParams;
  return <main className="mx-auto max-w-md p-8">
    <h1 className="mb-6 text-2xl font-semibold">Administrator sign in</h1>
    <form action={signIn} className="grid gap-4">
      <label>Email<input className="block w-full rounded border p-2" type="email" autoComplete="username" name="email" required /></label>
      <label>Password<input className="block w-full rounded border p-2" type="password" autoComplete="current-password" name="password" required /></label>
      {denied && <p role="alert">Administrator sign-in failed. Check your account credentials and access.</p>}
      <button className="rounded bg-[#800020] p-2 text-white">Sign in</button>
    </form>
  </main>;
}
