import { NextResponse } from "next/server";
import { and } from "@prisma/orm-postgres/orm-client";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({ ids: z.array(z.string()).max(100).optional() });

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiUser();
    let ids: string[] | undefined;
    try {
      const body = await request.json();
      ids = schema.parse(body).ids;
    } catch {
      ids = undefined;
    }

    await db.orm.public.Notification.where({ userId: user.id, channel: "IN_APP" })
      .where((n) => {
        const conditions = [n.status.neq("READ")];
        if (ids && ids.length > 0) conditions.push(n.id.in(ids));
        return and(...conditions);
      })
      .updateAndCount({ status: "READ", readAt: new Date() });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
