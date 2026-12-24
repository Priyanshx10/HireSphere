import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";

const updateSchema = z.object({
  notificationId: z.string().min(1).optional(),
  markAll: z.boolean().optional(),
}).refine(data => data.markAll === true || Boolean(data.notificationId), {
  message: "notificationId or markAll is required.",
});

export async function GET() {
  try {
    const user = await requireUser();
    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json({ notifications });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unable to load notifications." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const originError = guardMutationOrigin(req);
    if (originError) return originError;
    const user = await requireUser();
    const limited = await enforceRateLimit(req, "notifications", user.id, 60, 60 * 60 * 1000);
    if (limited) return limited;
    const data = updateSchema.parse(await req.json());

    if (data.markAll) {
      await prisma.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
    } else if (data.notificationId) {
      await prisma.notification.updateMany({
        where: { id: data.notificationId, userId: user.id },
        data: { readAt: new Date() },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.issues[0]?.message }, { status: 400 });
    console.error(error);
    return NextResponse.json({ error: "Unable to update notifications." }, { status: 500 });
  }
}
