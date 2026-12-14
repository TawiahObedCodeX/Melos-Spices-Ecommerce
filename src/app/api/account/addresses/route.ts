import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, notFound } from "@/lib/errors";
import { requireApiUser } from "@/lib/auth/session";
import { addressSchema } from "@/lib/validation/schemas";
import { enforceRateLimit, readJson } from "@/lib/api-helpers";
import { assertSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "address", 30, 15 * 60 * 1000);
    const user = await requireApiUser();
    const input = await readJson(request, addressSchema);

    const count = await db.orm.public.Address.where({ userId: user.id, deletedAt: null }).aggregate(
      (a) => ({ count: a.count() }),
    );
    if (count.count >= 10) {
      return NextResponse.json(
        { error: "You can save up to 10 addresses. Remove one to add another." },
        { status: 422 },
      );
    }
    const makeDefault = input.isDefault || count.count === 0;

    const address = await db.transaction(async (tx) => {
      if (makeDefault) {
        await tx.orm.public.Address.where({ userId: user.id }).updateAndCount({ isDefault: false });
      }
      return tx.orm.public.Address.create({
        userId: user.id,
        label: input.label || "Home",
        fullName: input.fullName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 || null,
        city: input.city,
        region: input.region,
        postalCode: input.postalCode || null,
        country: input.country || "Ghana",
        digitalAddress: input.digitalAddress || null,
        landmark: input.landmark || null,
        deliveryInstructions: input.deliveryInstructions || null,
        isDefault: makeDefault,
      });
    });

    return NextResponse.json({ ok: true, addressId: address.id, message: "Address saved." });
  } catch (error) {
    return errorResponse(error);
  }
}

const patchSchema = addressSchema.partial().extend({ id: z.string().min(1) });

export async function PATCH(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiUser();
    const input = await readJson(request, patchSchema);
    const existing = await db.orm.public.Address.where({ id: input.id }).first();
    if (!existing || existing.userId !== user.id || existing.deletedAt) throw notFound("Address not found.");

    await db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx.orm.public.Address.where({ userId: user.id }).updateAndCount({ isDefault: false });
      }
      await tx.orm.public.Address.where({ id: input.id }).update({
        ...(input.label !== undefined ? { label: input.label || "Home" } : {}),
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.line1 !== undefined ? { line1: input.line1 } : {}),
        ...(input.line2 !== undefined ? { line2: input.line2 || null } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.region !== undefined ? { region: input.region } : {}),
        ...(input.postalCode !== undefined ? { postalCode: input.postalCode || null } : {}),
        ...(input.digitalAddress !== undefined ? { digitalAddress: input.digitalAddress || null } : {}),
        ...(input.landmark !== undefined ? { landmark: input.landmark || null } : {}),
        ...(input.deliveryInstructions !== undefined
          ? { deliveryInstructions: input.deliveryInstructions || null }
          : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      });
    });

    return NextResponse.json({ ok: true, message: "Address updated." });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiUser();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw notFound("Address not found.");
    const existing = await db.orm.public.Address.where({ id }).first();
    if (!existing || existing.userId !== user.id || existing.deletedAt) throw notFound("Address not found.");

    await db.orm.public.Address.where({ id }).update({ deletedAt: new Date(), isDefault: false });
    if (existing.isDefault) {
      const next = await db.orm.public.Address.where({ userId: user.id, deletedAt: null })
        .orderBy((a) => a.createdAt.desc())
        .first();
      if (next) await db.orm.public.Address.where({ id: next.id }).update({ isDefault: true });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
