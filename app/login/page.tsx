"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "../password-field";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setFeedback("");
    setPasswordError(false);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        // Keep the email as typed; only the wrong password is cleared.
        if (response.status === 401) {
          setPassword("");
          setPasswordError(true);
        }
        throw new Error(result.message ?? "Unable to sign in.");
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Unable to sign in."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
<<<<<<< HEAD
    <main className="flex min-h-screen items-center justify-center bg-[#F7F7F2] px-6 py-12 text-[#181D25]">
      <section className="w-full max-w-md rounded-2xl border border-[#E5E6E1] bg-white p-8 shadow-[0_18px_55px_rgba(24,29,37,0.07)] sm:p-10">
        <div className="mb-9 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
=======
    <main className="flex min-h-dvh items-center justify-center bg-[#F7F7F2] px-4 py-6 text-[#181D25] sm:px-6 sm:py-12">
      <section className="w-full min-w-0 max-w-md rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_18px_55px_rgba(24,29,37,0.07)] sm:p-10">
        <div className="mb-8 flex items-center gap-3 sm:mb-9">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
>>>>>>> 395517d1d028cb55ca46a3bc3240ac24e340c4ea
            TF
          </div>
          <span className="text-lg font-semibold tracking-tight">TitanFit</span>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
          Welcome back
        </p>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.04em] sm:text-3xl">
          Sign in to your account
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#858D97]">
          Enter your email and password to continue to your gym workspace.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-[#343D4C]"
            >
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              className="h-[52px] w-full min-w-0 rounded-xl border border-[#E4E6E2] bg-[#FCFCFA] px-4 text-base outline-none focus:border-[#343D4C] focus:bg-white focus:ring-4 focus:ring-[#343D4C]/[0.06] sm:text-sm"
            />
          </div>

          <PasswordField
            id="password"
            name="password"
            label="Password"
            value={password}
            onChange={(event) => {
              setPassword(event.currentTarget.value);
              setPasswordError(false);
            }}
            autoComplete="current-password"
            hasError={passwordError}
          />

          <p className="-mt-2 text-right text-sm">
            <a href="/forgot-password" className="inline-flex min-h-11 items-center font-semibold text-[#343D4C] underline-offset-4 hover:underline">
              Forgot password?
            </a>
          </p>

          <button
            type="submit"
            disabled={loading}
            className="flex h-[54px] w-full items-center justify-center rounded-xl bg-[#343D4C] text-sm font-semibold text-white transition-colors hover:bg-[#252D3A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {feedback && (
          <p role="alert" className="mt-4 break-words text-sm text-red-600">
            {feedback}
          </p>
        )}

        <p className="mt-7 text-center text-sm text-[#858D97]">
          New to TitanFit?{" "}
          <a
            href="/signup"
            className="inline-flex min-h-11 items-center font-semibold text-[#343D4C] underline-offset-4 hover:underline"
          >
            Create an account
          </a>
        </p>
      </section>
    </main>
  );
}
