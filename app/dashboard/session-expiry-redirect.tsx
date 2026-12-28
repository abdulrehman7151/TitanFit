"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function SessionExpiryRedirect({
  expiresAt,
}: {
  expiresAt: number;
}) {
  const router = useRouter();

  useEffect(() => {
    let redirected = false;
    const redirectIfExpired = () => {
      if (redirected || Date.now() < expiresAt) {
        return;
      }

      redirected = true;
      router.replace("/login");
    };

    const timeout = window.setTimeout(
      redirectIfExpired,
      Math.max(0, expiresAt - Date.now())
    );
    window.addEventListener("focus", redirectIfExpired);
    document.addEventListener("visibilitychange", redirectIfExpired);

    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("focus", redirectIfExpired);
      document.removeEventListener("visibilitychange", redirectIfExpired);
    };
  }, [expiresAt, router]);

  return null;
}
