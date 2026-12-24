import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function incrementBucket(key: string, windowMs: number) {
  const resetAt = new Date(Date.now() + windowMs);
  const rows = await prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>(Prisma.sql`
    WITH cleanup AS (
      DELETE FROM "RateLimitBucket" WHERE "resetAt" < NOW() - INTERVAL '1 day'
    )
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
    VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
        ELSE "RateLimitBucket"."count" + 1
      END,
      "resetAt" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN EXCLUDED."resetAt"
        ELSE "RateLimitBucket"."resetAt"
      END
    RETURNING "count", "resetAt"
  `);
  return rows[0];
}

/**
 * A shared PostgreSQL-backed fixed-window limiter. It works across serverless
 * instances (unlike process-local Maps). The identifier and client IP buckets
 * are both checked to make simple IP rotation less useful for login attacks.
 */
export async function enforceRateLimit(
  req: NextRequest,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<NextResponse | null> {
  const ip = req.headers.get("x-vercel-forwarded-for")
    || req.headers.get("x-real-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  try {
    const [ipBucket, identifierBucket] = await Promise.all([
      incrementBucket(`ip:${scope}:${digest(ip)}`, windowMs),
      incrementBucket(`id:${scope}:${digest(identifier.toLowerCase())}`, windowMs),
    ]);
    const blocked = [ipBucket, identifierBucket].find(bucket => bucket.count > limit);
    if (!blocked) return null;
    const retryAfter = Math.max(1, Math.ceil((blocked.resetAt.getTime() - Date.now()) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
    );
  } catch (error) {
    // Fail closed: if the shared limiter cannot be reached, don't silently
    // disable protection on authentication and other abuse-sensitive routes.
    console.error("Rate limiter unavailable", error);
    return NextResponse.json(
      { error: "Service temporarily unavailable. Please retry shortly." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
