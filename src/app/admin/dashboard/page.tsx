import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { backendFetch } from "@/utils/backendFetch";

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
    const response = await backendFetch("/api/beta/feedback");
    if (response.ok) {
      const entries: unknown = await response.json();
      if (Array.isArray(entries) && entries.every(entry => entry && typeof entry.id === "string" &&
        typeof entry.title === "string" && typeof entry.description === "string")) feedback = entries;
    }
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
