import { SignJWT, jwtVerify } from "jose";

export const sessionCookieName = "titanfit_session";
export const sessionDurationSeconds = 60 * 60 * 24 * 7;

const sessionIssuer = "titanfit";
const sessionAudience = "titanfit-app";

function getSigningKey() {
  const secret = process.env.JWT_SECRET;
  const key = secret ? new TextEncoder().encode(secret) : null;

  if (!key || key.byteLength < 32) {
    throw new Error("JWT_SECRET must be set to at least 32 bytes.");
  }

  return key;
}

export function assertSessionSecret() {
  getSigningKey();
}

export async function createSessionToken(userId: string, email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(sessionIssuer)
    .setAudience(sessionAudience)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${sessionDurationSeconds}s`)
    .sign(getSigningKey());
}

export async function verifySessionToken(token?: string) {
  if (!token) {
    return null;
  }

  const key = getSigningKey();

  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: sessionIssuer,
      audience: sessionAudience,
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    return {
      userId: payload.sub,
      email: payload.email,
      expiresAt: payload.exp * 1000,
    };
  } catch {
    return null;
  }
}
