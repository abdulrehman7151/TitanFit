"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed.");
  return data;
}

const btn = "min-h-11 rounded-xl px-4 text-sm font-medium disabled:opacity-50";
const input = "min-h-11 w-full rounded-xl border border-[#E5E6E1] bg-white px-3 text-sm outline-none focus:border-[#343D4C]";

export function StatusActions({ gymId, gymName, status }: { gymId: string; gymName: string; status: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function change(next: string) {
    if (!window.confirm(`Change ${gymName} status to ${next}? This only updates the admin status; the gym owner keeps access for now.`)) return;
    setBusy(true); setMsg("");
    try { await post(`/api/admin/gyms/${gymId}/status`, { status: next }); router.refresh(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed."); } finally { setBusy(false); }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {status !== "ACTIVE" && <button disabled={busy} onClick={() => change("ACTIVE")} className={`${btn} bg-green-600 text-white`}>{status === "SUSPENDED" ? "Reactivate" : "Activate"}</button>}
        {status !== "INACTIVE" && <button disabled={busy} onClick={() => change("INACTIVE")} className={`${btn} bg-amber-500 text-white`}>Deactivate</button>}
        {status !== "SUSPENDED" && <button disabled={busy} onClick={() => change("SUSPENDED")} className={`${btn} bg-red-600 text-white`}>Suspend</button>}
      </div>
      {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
    </div>
  );
}

export function SubscriptionForm({ gymId }: { gymId: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    try {
      await post(`/api/admin/gyms/${gymId}/subscription`, {
        plan: f.get("plan"), amount: Number(f.get("amount")),
        startsAt: f.get("startsAt"), expiresAt: f.get("expiresAt"),
        recordPayment: f.get("recordPayment") === "on", reference: f.get("reference"),
      });
      e.currentTarget.reset(); router.refresh();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Failed."); } finally { setBusy(false); }
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <select name="plan" className={input} required>
        <option value="MONTHLY">Monthly</option><option value="QUARTERLY">Quarterly</option>
        <option value="HALF_YEARLY">Half yearly</option><option value="YEARLY">Yearly</option>
      </select>
      <input name="amount" type="number" min="0" step="0.01" placeholder="Amount (Rs)" className={input} required />
      <label className="text-xs text-[#68717D]">Start<input name="startsAt" type="date" defaultValue={today} className={`${input} mt-1`} required /></label>
      <label className="text-xs text-[#68717D]">Expiry<input name="expiresAt" type="date" className={`${input} mt-1`} required /></label>
      <input name="reference" placeholder="Payment reference (optional)" className={input} />
      <label className="flex items-center gap-2 text-sm"><input name="recordPayment" type="checkbox" defaultChecked className="h-4 w-4" /> Also record successful payment</label>
      <button disabled={busy} className={`${btn} bg-[#343D4C] text-white sm:col-span-2`}>{busy ? "Saving…" : "Add subscription"}</button>
      {msg && <p className="text-sm text-red-600 sm:col-span-2">{msg}</p>}
    </form>
  );
}

export function PaymentForm({ gymId }: { gymId: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    try {
      await post(`/api/admin/gyms/${gymId}/payment`, {
        amount: Number(f.get("amount")), status: f.get("status"),
        reference: f.get("reference"), paidAt: f.get("paidAt"),
      });
      e.currentTarget.reset(); router.refresh();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Failed."); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <input name="amount" type="number" min="0" step="0.01" placeholder="Amount (Rs)" className={input} required />
      <select name="status" className={input}><option value="SUCCESS">Successful</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option></select>
      <input name="reference" placeholder="Transaction reference (optional)" className={input} />
      <input name="paidAt" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={input} required />
      <button disabled={busy} className={`${btn} bg-[#343D4C] text-white sm:col-span-2`}>{busy ? "Saving…" : "Record payment"}</button>
      {msg && <p className="text-sm text-red-600 sm:col-span-2">{msg}</p>}
    </form>
  );
}
