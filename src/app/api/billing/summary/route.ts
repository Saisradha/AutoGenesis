import { createClient } from "@/utils/supabase/server";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return Response.json({ error: "Sign in to view billing." }, { status: 401 });
  const [account, invoices] = await Promise.all([
    db.from("user_credits").select("subscription_tier,remaining_credits,monthly_credits,renews_at")
      .eq("user_id", user.id).maybeSingle(),
    db.from("usage_invoices").select("id,description,amount_cents,currency,status,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (account.error || invoices.error) return Response.json({ error: "Billing records are unavailable." }, { status: 503 });
  return Response.json({ account: account.data, invoices: invoices.data }, { headers: { "Cache-Control": "private, no-store" } });
}
