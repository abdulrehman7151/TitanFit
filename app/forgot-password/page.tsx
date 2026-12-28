"use client";
import { FormEvent, useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setFeedback("");
    try {
      const r = await fetch("/api/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const result: { message?: string } = await r.json();
      setFeedback(result.message ?? "If an account exists for that email, a reset link has been sent.");
    } catch { setFeedback("Unable to send the reset link. Please try again."); }
    finally { setLoading(false); }
  };
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F7F7F2] px-4 py-6 text-[#181D25] sm:px-6 sm:py-12">
      <section className="w-full min-w-0 max-w-md rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_18px_55px_rgba(24,29,37,0.07)] sm:p-10">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">TF</div>
          <span className="text-lg font-semibold tracking-tight">TitanFit</span>
        </div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.04em] sm:text-3xl">Forgot password?</h1>
        <p className="mt-3 text-sm leading-6 text-[#858D97]">Enter your account email and we will send you a reset link.</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium text-[#343D4C]">Email address</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              className="h-[52px] w-full min-w-0 rounded-xl border border-[#E4E6E2] bg-[#FCFCFA] px-4 text-base outline-none focus:border-[#343D4C] focus:bg-white focus:ring-4 focus:ring-[#343D4C]/[0.06] sm:text-sm" />
          </div>
          <button type="submit" disabled={loading} className="flex h-[54px] w-full items-center justify-center rounded-xl bg-[#343D4C] text-sm font-semibold text-white hover:bg-[#252D3A] disabled:opacity-60">
            {loading ? "Sending..." : "Send reset link"}
          </button>
        </form>
        {feedback && <p role="status" className="mt-4 break-words text-sm text-[#343D4C]">{feedback}</p>}
        <p className="mt-7 text-center text-sm text-[#858D97]">Remember it?{" "}
          <a href="/login" className="inline-flex min-h-11 items-center font-semibold text-[#343D4C] underline-offset-4 hover:underline">Sign in</a>
        </p>
      </section>
    </main>
  );
}
