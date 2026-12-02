"use client";

import { useEffect, useRef, useState } from "react";

interface BillingSummary {
  account: { subscription_tier: string; remaining_credits: number; monthly_credits: number; renews_at: string | null } | null;
  invoices: { id: string; description: string | null; amount_cents: number; currency: string; status: string; created_at: string }[];
}

function BillingDetails({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [records, setRecords] = useState<BillingSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/billing/summary", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Billing unavailable");
        setRecords(await response.json());
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => { controller.abort(); modal?.close(); };
  }, []);

  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="billing-heading"
    className="m-auto w-full max-w-xl rounded-lg border border-[#382831] bg-[#171016] p-6 text-[#f5eef1] backdrop:bg-black/70">
    <header className="mb-6 flex items-center justify-between">
      <h2 id="billing-heading" className="text-xl font-semibold">Billing</h2>
      <button onClick={onClose} className="rounded border px-3 py-1">Close</button>
    </header>
    {error ? <p role="alert">Billing records are unavailable. Reopen billing to try again.</p> :
      !records ? <p role="status">Loading billing records…</p> : <>
        {records.account ? <section className="space-y-2">
          <h3 className="font-semibold capitalize">{records.account.subscription_tier} plan</h3>
          <p>{records.account.remaining_credits} credits remaining · {records.account.monthly_credits} per month</p>
          {records.account.renews_at && <p>Renews {new Date(records.account.renews_at).toLocaleDateString()}</p>}
        </section> : <p>No subscription record is available for this account.</p>}
        <h3 className="mb-2 mt-6 font-semibold">Invoice history</h3>
        {records.invoices.length === 0 ? <p>No invoices recorded.</p> :
          <ul>{records.invoices.map(invoice => <li key={invoice.id} className="border-t border-[#382831] py-2">
            <p>{invoice.description || "Invoice"} · {invoice.status}</p>
            <p>{new Date(invoice.created_at).toLocaleDateString()} · {invoice.currency.toUpperCase()} {(invoice.amount_cents / 100).toFixed(2)}</p>
          </li>)}</ul>}
      </>}
  </dialog>;
}

export function BillingModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return isOpen ? <BillingDetails onClose={onClose} /> : null;
}
