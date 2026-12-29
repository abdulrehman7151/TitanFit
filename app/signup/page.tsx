"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "../password-field";

type SignupForm = {
    fullName: string;
    email: string;
    phone: string;
    gymName: string;
    password: string;
    confirmPassword: string;
};

type TextFieldName = "fullName" | "email" | "phone" | "gymName";

const fields: {
    name: TextFieldName;
    label: string;
    placeholder: string;
    type: string;
    autoComplete: string;
    inputMode?: "email" | "tel" | "text";
}[] = [
    {
        name: "fullName",
        label: "Full name",
        placeholder: "Enter your full name",
        type: "text",
        autoComplete: "name",
    },
    {
        name: "email",
        label: "Email address",
        placeholder: "you@example.com",
        type: "email",
        autoComplete: "email",
        inputMode: "email",
    },
    {
        name: "phone",
        label: "Phone number",
        placeholder: "+92 300 1234567",
        type: "tel",
        autoComplete: "tel",
        inputMode: "tel",
    },
    {
        name: "gymName",
        label: "Gym name",
        placeholder: "Enter your gym name",
        type: "text",
        autoComplete: "organization",
    },
];

export default function SignupPage() {
    const router = useRouter();
    const [form, setForm] = useState<SignupForm>({
        fullName: "",
        email: "",
        phone: "",
        gymName: "",
        password: "",
        confirmPassword: "",
    });

    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState("");
    const [hasError, setHasError] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<
        Partial<Record<keyof SignupForm, string>>
    >({});

    const passwordRules = [
        {
            label: "At least 8 characters",
            met: form.password.length >= 8,
        },
        {
            label: "Includes a letter (a-z)",
            met: /[A-Za-z]/.test(form.password),
        },
        {
            label: "Includes a number (0-9)",
            met: /[0-9]/.test(form.password),
        },
    ];
    const passwordValid = passwordRules.every((rule) => rule.met);
    const passwordsMatch =
        form.confirmPassword.length > 0 &&
        form.password === form.confirmPassword;

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.currentTarget;
        setForm((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => {
            if (!current[name as keyof SignupForm]) return current;
            const next = { ...current };
            delete next[name as keyof SignupForm];
            return next;
        });
    };

    // Only the wrong field is cleared; everything else stays as typed.
    const clearField = (field: keyof SignupForm) => {
        setForm((current) => {
            const next = { ...current, [field]: "" };
            if (field === "password") {
                next.confirmPassword = "";
            }
            return next;
        });
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFeedback("");
        setHasError(false);
        setFieldErrors({});

        if (!passwordValid) {
            setHasError(true);
            setFieldErrors({
                password:
                    "Password must be at least 8 characters and include both letters and numbers.",
            });
            setFeedback("Please fix the password and try again.");
            clearField("password");
            return;
        }

        if (form.password !== form.confirmPassword) {
            setHasError(true);
            setFieldErrors({
                confirmPassword: "Passwords do not match.",
            });
            setFeedback("Passwords do not match. Please re-enter the confirm password.");
            clearField("confirmPassword");
            return;
        }

        setLoading(true);

        try {
            const payload = {
                fullName: form.fullName,
                email: form.email,
                phone: form.phone,
                gymName: form.gymName,
                password: form.password,
            };
            const response = await fetch("/api/signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const result: { message?: string; field?: string; redirectTo?: string } =
                await response.json();

            if (!response.ok) {
                const field = result.field as keyof SignupForm | undefined;
                if (field && field in form) {
                    setFieldErrors({
                        [field]: result.message ?? "Please check this field.",
                    });
                    clearField(field);
                }
                throw new Error(result.message ?? "Unable to create your account.");
            }

            setHasError(false);
            router.replace(result.redirectTo === "/admin" ? "/admin" : "/dashboard");
            router.refresh();
        } catch (error) {
            setHasError(true);
            setFeedback(
                error instanceof Error
                    ? error.message
                    : "Unable to create your account. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-dvh bg-[#F7F7F2] text-[#181D25]">
            <div className="grid min-h-dvh lg:grid-cols-2">

                {/* LEFT: PRODUCT SHOWCASE (desktop only) */}
                <section className="relative hidden flex-col justify-between overflow-hidden px-8 py-9 sm:px-12 lg:flex lg:px-16 lg:py-12">

                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
                            TF
                        </div>
                        <span className="text-lg font-semibold tracking-tight">
                            TitanFit
                        </span>
                    </div>

                    <div className="mx-auto my-16 w-full max-w-xl lg:my-0 lg:py-16">
                        <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#737B87]">
                            Management, made simple
                        </p>

                        <h1 className="max-w-lg text-4xl font-semibold leading-[1.12] tracking-[-0.045em] sm:text-5xl xl:text-6xl">
                            Run your gym.
                            <br />
                            <span className="text-[#7B8491]">
                                Not the paperwork.
                            </span>
                        </h1>

                        <p className="mt-6 max-w-md text-base leading-7 text-[#737B87]">
                            One place to manage memberships, track payments,
                            organize your team, and keep your business moving.
                        </p>

                        {/* PRODUCT PREVIEW */}
                        <div className="mt-12 overflow-hidden rounded-2xl border border-[#E5E6E1] bg-white shadow-[0_18px_55px_rgba(24,29,37,0.07)]">
                            <div className="flex items-center justify-between border-b border-[#ECEDE9] px-5 py-4">
                                <div className="flex items-center gap-2">
                                    <div className="h-2.5 w-2.5 rounded-full bg-[#343D4C]" />
                                    <span className="text-sm font-semibold">Overview</span>
                                </div>
                                <span className="text-xs text-[#9299A2]">
                                    Dashboard preview
                                </span>
                            </div>

                            <div className="p-5 sm:p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-[#9299A2]">
                                            Welcome back
                                        </p>
                                        <h2 className="mt-1 text-xl font-semibold tracking-tight">
                                            Your gym at a glance
                                        </h2>
                                    </div>
                                    <div className="rounded-lg bg-[#F2F3F0] px-3 py-2 text-xs text-[#555E6B]">
                                        This month
                                    </div>
                                </div>

                                <div className="mt-7 grid grid-cols-2 gap-3">
                                    {[
                                        { label: "Total members", value: "1,248" },
                                        { label: "Active memberships", value: "986" },
                                        { label: "Monthly revenue", value: "Rs. 4.8L" },
                                        { label: "Pending payments", value: "32" },
                                    ].map((item) => (
                                        <div
                                            key={item.label}
                                            className="rounded-xl border border-[#ECEDE9] p-4"
                                        >
                                            <p className="text-xs text-[#9299A2]">
                                                {item.label}
                                            </p>
                                            <p className="mt-2 text-2xl font-semibold tracking-tight">
                                                {item.value}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-5 rounded-xl border border-[#ECEDE9] p-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-semibold">
                                            Recent activity
                                        </p>
                                        <span className="text-xs text-[#9299A2]">
                                            Sample data
                                        </span>
                                    </div>

                                    {[
                                        ["New membership", "Today"],
                                        ["Payment received", "Today"],
                                        ["Membership renewed", "Yesterday"],
                                    ].map(([title, time]) => (
                                        <div
                                            key={title}
                                            className="flex items-center justify-between border-b border-[#F0F0ED] py-3 last:border-0 last:pb-0"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="h-2 w-2 rounded-full bg-[#687889]" />
                                                <span className="text-sm text-[#454D58]">
                                                    {title}
                                                </span>
                                            </div>
                                            <span className="text-xs text-[#9299A2]">
                                                {time}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium text-[#737B87]">
                            <span>Membership management</span>
                            <span>Payment tracking</span>
                            <span>Member records</span>
                        </div>
                    </div>

                    <p className="text-xs text-[#9299A2]">
                        © 2026 TitanFit. All rights reserved.
                    </p>
                </section>

                {/* RIGHT: SIGNUP FORM (only panel on mobile) */}
                <section className="flex min-w-0 items-start justify-center bg-white px-4 py-8 sm:px-12 sm:py-14 lg:items-center lg:border-l lg:border-[#E8E9E4] lg:px-16">
                    <div className="w-full min-w-0 max-w-md">

                        <div className="mb-8 flex items-center gap-3 lg:hidden">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#343D4C] text-sm font-bold text-white">
                                TF
                            </div>
                            <span className="text-lg font-semibold tracking-tight">
                                TitanFit
                            </span>
                        </div>

                        <div className="mb-8 sm:mb-10">
                            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#7B8491]">
                                Get started
                            </p>

                            <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
                                Create your account
                            </h2>

                            <p className="mt-3 text-sm leading-6 text-[#858D97]">
                                Set up your gym workspace and start managing
                                your business in one place.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5" noValidate>

                            {fields.map((field) => (
                                <div key={field.name}>
                                    <label
                                        htmlFor={field.name}
                                        className="mb-2 block text-sm font-medium text-[#343D4C]"
                                    >
                                        {field.label}
                                    </label>

                                    <input
                                        id={field.name}
                                        name={field.name}
                                        type={field.type}
                                        autoComplete={field.autoComplete}
                                        inputMode={field.inputMode}
                                        value={form[field.name]}
                                        onChange={handleChange}
                                        placeholder={field.placeholder}
                                        required
                                        aria-invalid={fieldErrors[field.name] ? true : undefined}
                                        className={`h-[52px] w-full min-w-0 rounded-xl border bg-[#FCFCFA] px-4 text-base text-[#181D25] outline-none transition-all duration-200 placeholder:text-[#A5ABB2] focus:bg-white focus:ring-4 sm:text-sm ${
                                            fieldErrors[field.name]
                                                ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                                                : "border-[#E4E6E2] hover:border-[#B8BEC5] focus:border-[#343D4C] focus:ring-[#343D4C]/[0.06]"
                                        }`}
                                    />
                                    {fieldErrors[field.name] && (
                                        <p role="alert" className="mt-2 text-xs text-red-600">
                                            {fieldErrors[field.name]}
                                        </p>
                                    )}
                                </div>
                            ))}

                            <div>
                                <PasswordField
                                    id="password"
                                    name="password"
                                    label="Password"
                                    value={form.password}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    placeholder="Enter your password"
                                    minLength={8}
                                    hasError={Boolean(fieldErrors.password)}
                                />
                                <ul className="mt-2 space-y-1" aria-label="Password requirements">
                                    {passwordRules.map((rule) => (
                                        <li
                                            key={rule.label}
                                            className={`flex items-center gap-1.5 text-xs transition-colors ${
                                                rule.met
                                                    ? "font-medium text-green-600"
                                                    : "text-[#858D97]"
                                            }`}
                                        >
                                            <svg
                                                width="14"
                                                height="14"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                {rule.met ? (
                                                    <path d="M20 6 9 17l-5-5" />
                                                ) : (
                                                    <circle cx="12" cy="12" r="9" />
                                                )}
                                            </svg>
                                            {rule.label}
                                        </li>
                                    ))}
                                </ul>
                                {fieldErrors.password && (
                                    <p role="alert" className="mt-2 text-xs text-red-600">
                                        {fieldErrors.password}
                                    </p>
                                )}
                            </div>

                            <div>
                                <PasswordField
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    label="Confirm password"
                                    value={form.confirmPassword}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    placeholder="Re-enter your password"
                                    hasError={Boolean(
                                        fieldErrors.confirmPassword ||
                                            (form.confirmPassword.length > 0 &&
                                                !passwordsMatch)
                                    )}
                                />
                                {form.confirmPassword.length > 0 &&
                                    (passwordsMatch ? (
                                        <p className="mt-2 text-xs font-medium text-green-600">
                                            Passwords match.
                                        </p>
                                    ) : (
                                        <p role="alert" className="mt-2 text-xs text-red-600">
                                            Passwords do not match.
                                        </p>
                                    ))}
                                {fieldErrors.confirmPassword &&
                                    form.confirmPassword.length === 0 && (
                                        <p role="alert" className="mt-2 text-xs text-red-600">
                                            {fieldErrors.confirmPassword}
                                        </p>
                                    )}
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="mt-3 flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#343D4C] text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#252D3A] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? "Creating account..." : "Create account"}
                                {!loading && <span aria-hidden="true">→</span>}
                            </button>
                        </form>

                        {feedback && (
                            <p
                                role={hasError ? "alert" : "status"}
                                className={`mt-4 break-words text-sm ${hasError ? "text-red-600" : "text-green-700"}`}
                            >
                                {feedback}
                            </p>
                        )}

                        <p className="mt-7 text-center text-sm text-[#858D97]">
                            Already have an account?{" "}
                            <a
                                href="/login"
                                className="inline-flex min-h-11 items-center font-semibold text-[#343D4C] underline-offset-4 hover:underline"
                            >
                                Sign in
                            </a>
                        </p>

                        <p className="mt-10 text-center text-xs leading-5 text-[#A0A6AD] sm:mt-12">
                            By creating an account, you agree to our Terms
                            of Service and Privacy Policy.
                        </p>
                    </div>
                </section>
            </div>
        </main>
    );
}
