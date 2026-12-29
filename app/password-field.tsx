"use client";

import { ChangeEvent, useState } from "react";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  autoComplete: string;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
  hasError?: boolean;
};

export default function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  minLength,
  maxLength = 128,
  required = true,
  hasError = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-[#343D4C]"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          value={value}
          onChange={onChange}
          required={required}
          aria-invalid={hasError || undefined}
          className={`h-[52px] w-full min-w-0 rounded-xl border bg-[#FCFCFA] px-4 pr-12 text-base text-[#181D25] outline-none transition-all duration-200 placeholder:text-[#A5ABB2] focus:bg-white focus:ring-4 sm:text-sm ${
            hasError
              ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
              : "border-[#E4E6E2] hover:border-[#B8BEC5] focus:border-[#343D4C] focus:ring-[#343D4C]/[0.06]"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#7B8491] transition-colors hover:bg-[#F2F3F0] hover:text-[#343D4C] focus:outline-none focus:ring-2 focus:ring-[#343D4C]/30"
        >
          {visible ? (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10.733 5.076a10.744 10.744 0 0 1 1.267-.074c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.444 2.29" />
              <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
              <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.633c.081-.15.167-.315.279-.48a10.68 10.68 0 0 1 4.744-4.744" />
              <path d="M2 2l20 20" />
            </svg>
          ) : (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
