"use client";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import PasswordField from "../password-field";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [feedback, setFeedback] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const criteria = [
    { label: "At least 8 characters", ok: password.length >= 8 },
    { label: "Includes a letter (a-z)", ok: /[A-Za-z]/.test(password) },
    { label: "Includes a number (0-9)", ok: /[0-9]/.test(password) },
  ];
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFeedback("");
    if (password !== confirm) { setConfirm(""); setFeedback("Passwords do not match."); return; }
    setLoading(true);
    try {
      const r = await fetch("/api/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const result: { message?: string } = await r.json();
      if (!r.ok) throw new Error(result.message ?? "Unable to reset password.");
      setDone(true); setFeedback(result.message ?? "Password updated.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Unable to reset password."); }
    finally { setLoading(false); }
  };
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F7F7F2] px-4 py-6 text-[#181D25] sm:px-6 sm:py-12">
      <section className="w-full min-w-0 max-w-md rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_18px_55px_rgba(24,29,37,0.07)] sm:p-10">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">TF</div>
          <span className="text-lg font-semibold tracking-tight">TitanFit</span>
        </div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.04em] sm:text-3xl">Set a new password</h1>
        {!token && <p role="alert" className="mt-3 text-sm text-red-600">This link is missing its token. Request a new one from the forgot password page.</p>}
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            <PasswordField id="password" name="password" label="New password" value={password}
              onChange={(e) => setPassword(e.currentTarget.value)} autoComplete="new-password" />
            <ul className="mt-2 space-y-1 text-sm">
              {criteria.map((c) => (
                <li key={c.label} className={c.ok ? "font-medium text-green-600" : "text-[#858D97]"}>{c.ok ? "✓ " : "• "}{c.label}</li>
              ))}
            </ul>
          </div>
          <PasswordField id="confirm" name="confirm" label="Confirm password" value={confirm}
            onChange={(e) => setConfirm(e.currentTarget.value)} autoComplete="new-password" />
          <button type="submit" disabled={loading || done || !token} className="flex h-[54px] w-full items-center justify-center rounded-xl bg-[#343D4C] text-sm font-semibold text-white hover:bg-[#252D3A] disabled:opacity-60">
            {loading ? "Updating..." : "Update password"}
          </button>
        </form>
        {feedback && <p role="status" className={`mt-4 break-words text-sm ${done ? "text-green-600" : "text-red-600"}`}>{feedback}</p>}
        <p className="mt-7 text-center text-sm text-[#858D97]">
          <a href="/login" className="inline-flex min-h-11 items-center font-semibold text-[#343D4C] underline-offset-4 hover:underline">Back to sign in</a>
        </p>
      </section>
    </main>
  );
}
export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
