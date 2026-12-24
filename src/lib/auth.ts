import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@/generated/prisma/client";

const COOKIE = "hiresphere_session";
const ISSUER = "hiresphere";
const AUDIENCE = "hiresphere-web";
function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) throw new Error("Cannot create a session for a missing user.");
  const token = await new SignJWT({ sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    priority: "high",
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  // Clear the browser cookie first so logout still works if the database is
  // temporarily unavailable. Server-side revocation is best-effort afterwards.
  cookieStore.delete(COOKIE);
  if (!token) return;
  try {
    const { payload } = await jwtVerify(token, key(), { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] });
    if (payload.sub && typeof payload.sv === "number") {
      await prisma.user.updateMany({
        where: { id: payload.sub, sessionVersion: payload.sv },
        data: { sessionVersion: { increment: 1 } },
      });
    }
  } catch (error) {
    console.error("Session revocation failed after cookie deletion", error);
  }
}

export async function getCurrentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.sv !== "number") return null;
    const user = await prisma.user.findUnique({
      where: { id: String(payload.sub) },
      select: {
        id: true, name: true, email: true, role: true, headline: true,
        location: true, skills: true, emailVerifiedAt: true, sessionVersion: true,
      },
    });
    if (!user || user.sessionVersion !== payload.sv) return null;
    if (user.role === "ADMIN" && user.email.toLowerCase() !== "priyanshyadav1012@gmail.com") return null;
    return { id: user.id, name: user.name, email: user.email, role: user.role, headline: user.headline, location: user.location, skills: user.skills, emailVerifiedAt: user.emailVerifiedAt };
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Authentication required.", 401);
  return user;
}
export async function requireRole(...roles: UserRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new AuthError("Insufficient permissions.", 403);
  return user;
}
