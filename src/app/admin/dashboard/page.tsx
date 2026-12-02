import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

interface Feedback {
  id: string;
  title: string;
  description: string;
}

export default async function AdminDashboard() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/admin/login");
  if (user.is_anonymous || user.app_metadata.role !== "admin") notFound();

  let feedback: Feedback[] | null = null;
  try {
    const { data, error } = await client.from("beta_feedback").select("id,title,description")
      .order("created_at", { ascending: false }).limit(100);
    if (!error) feedback = data;
  } catch {
    // Keep service outages distinguishable from an empty inbox.
  }
  return <main className="mx-auto max-w-3xl space-y-6 p-8">
    <h1 className="text-2xl font-semibold">Administration</h1>
    <h2 className="text-lg">Feedback inbox</h2>
    {feedback === null ? <p role="alert">Feedback is unavailable. Refresh to try again.</p> :
      feedback.length === 0 ? <p>No feedback received.</p> :
      <ul>{feedback.map(entry => <li className="border-b py-3" key={entry.id}>
        <strong>{entry.title}</strong><p>{entry.description}</p>
      </li>)}</ul>}
  </main>;
}
