"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type EditableProfile = {
  fullName: string;
  email: string;
  phone: string;
  gymName: string;
};

type ProfileData = EditableProfile & {
  createdAt: string;
};

type ApiResult = {
  message?: string;
  profile?: EditableProfile;
};

const profileFields: {
  key: keyof EditableProfile;
  label: string;
  type: "text" | "email" | "tel";
  maxLength: number;
}[] = [
  { key: "fullName", label: "Full name", type: "text", maxLength: 120 },
  { key: "email", label: "Email address", type: "email", maxLength: 254 },
  { key: "phone", label: "Phone number", type: "tel", maxLength: 40 },
  { key: "gymName", label: "Gym name", type: "text", maxLength: 160 },
];

const inputClassName =
  "h-12 w-full rounded-xl border border-[#E2E5E1] bg-[#FCFCFA] px-4 text-sm text-[#181D25] outline-none transition focus:border-[#657487] focus:bg-white focus:ring-4 focus:ring-[#657487]/10";

export function ProfileForms({ initialProfile }: { initialProfile: ProfileData }) {
  const router = useRouter();
  const [profile, setProfile] = useState<EditableProfile>({
    fullName: initialProfile.fullName,
    email: initialProfile.email,
    phone: initialProfile.phone,
    gymName: initialProfile.gymName,
  });
  const [profileFeedback, setProfileFeedback] = useState("");
  const [profileHasError, setProfileHasError] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState("");
  const [passwordHasError, setPasswordHasError] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileLoading(true);
    setProfileFeedback("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const result: ApiResult = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to update your profile.");
      }

      if (result.profile) {
        setProfile(result.profile);
      }
      setProfileHasError(false);
      setProfileFeedback(result.message ?? "Profile updated.");
      router.refresh();
    } catch (error) {
      setProfileHasError(true);
      setProfileFeedback(
        error instanceof Error ? error.message : "Unable to update your profile."
      );
    } finally {
      setProfileLoading(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordFeedback("");

    if (newPassword !== confirmPassword) {
      setPasswordHasError(true);
      setPasswordFeedback("The new passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    try {
      const response = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result: ApiResult = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to change your password.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordHasError(false);
      setPasswordFeedback(result.message ?? "Password changed.");
    } catch (error) {
      setPasswordHasError(true);
      setPasswordFeedback(
        error instanceof Error ? error.message : "Unable to change your password."
      );
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={saveProfile}
        className="rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_12px_36px_rgba(24,29,37,0.04)] sm:p-8"
      >
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-[#343D4C]">
            Account information
          </h2>
          <p className="mt-1 text-sm text-[#8B929B]">
            These details identify your gym account.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {profileFields.map((field) => (
            <div key={field.key}>
              <label
                htmlFor={`profile-${field.key}`}
                className="mb-2 block text-sm font-medium text-[#343D4C]"
              >
                {field.label}
              </label>
              <input
                id={`profile-${field.key}`}
                name={field.key}
                type={field.type}
                value={profile[field.key]}
                maxLength={field.maxLength}
                required
                autoComplete={
                  field.key === "email"
                    ? "email"
                    : field.key === "phone"
                      ? "tel"
                      : "off"
                }
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    [field.key]: event.currentTarget.value,
                  }))
                }
                className={inputClassName}
              />
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs text-[#8B929B]">
          Account created{" "}
          {new Date(initialProfile.createdAt).toLocaleDateString("en-PK", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          })}
        </p>
        {profileFeedback && (
          <p
            role={profileHasError ? "alert" : "status"}
            className={`mt-4 text-sm ${profileHasError ? "text-red-600" : "text-green-700"}`}
          >
            {profileFeedback}
          </p>
        )}
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={profileLoading}
            className="rounded-xl bg-[#343D4C] px-5 py-3 text-sm font-semibold text-white hover:bg-[#252D3A] disabled:opacity-50"
          >
            {profileLoading ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      <form
        onSubmit={changePassword}
        className="rounded-2xl border border-[#E5E6E1] bg-white p-6 shadow-[0_12px_36px_rgba(24,29,37,0.04)] sm:p-8"
      >
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-[#343D4C]">
            Change password
          </h2>
          <p className="mt-1 text-sm text-[#8B929B]">
            Confirm your current password before choosing a new one.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="current-password"
              className="mb-2 block text-sm font-medium text-[#343D4C]"
            >
              Current password
            </label>
            <input
              id="current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              value={currentPassword}
              onChange={(event) =>
                setCurrentPassword(event.currentTarget.value)
              }
              className={inputClassName}
            />
          </div>
          <div>
            <label
              htmlFor="new-password"
              className="mb-2 block text-sm font-medium text-[#343D4C]"
            >
              New password
            </label>
            <input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.currentTarget.value)}
              className={inputClassName}
            />
          </div>
          <div>
            <label
              htmlFor="confirm-password"
              className="mb-2 block text-sm font-medium text-[#343D4C]"
            >
              Confirm new password
            </label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.currentTarget.value)
              }
              className={inputClassName}
            />
          </div>
        </div>
        {passwordFeedback && (
          <p
            role={passwordHasError ? "alert" : "status"}
            className={`mt-4 text-sm ${passwordHasError ? "text-red-600" : "text-green-700"}`}
          >
            {passwordFeedback}
          </p>
        )}
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={passwordLoading}
            className="rounded-xl border border-[#D9DDE1] px-5 py-3 text-sm font-semibold text-[#343D4C] hover:bg-[#F7F7F2] disabled:opacity-50"
          >
            {passwordLoading ? "Updating..." : "Change password"}
          </button>
        </div>
      </form>
    </div>
  );
}
