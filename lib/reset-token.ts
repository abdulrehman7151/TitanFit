import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || new TextEncoder().encode(secret).byteLength < 32) {
    throw new Error("JWT_SECRET must be set to at least 32 bytes.");
  }
  return new TextEncoder().encode(secret);
}

// Fingerprint of the current password hash: once the password changes,
// every outstanding reset link stops working (single use in practice).
export function passwordFingerprint(passwordHash: string | null) {
  return createHash("sha256").update(passwordHash ?? "").digest("hex").slice(0, 32);
}

export async function createResetToken(userId: string, email: string, fingerprint: string) {
  return new SignJWT({ email, fp: fingerprint, purpose: "password-reset" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("titanfit")
    .setAudience("titanfit-password-reset")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(key());
}

export async function verifyResetToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      issuer: "titanfit",
      audience: "titanfit-password-reset",
    });
    if (
      payload.purpose !== "password-reset" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fp !== "string"
    ) return null;
    return { userId: payload.sub, email: payload.email, fingerprint: payload.fp };
  } catch {
    return null;
  }
}
