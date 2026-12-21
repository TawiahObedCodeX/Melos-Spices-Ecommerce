import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { env } from "@/lib/env";
import { errorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/origin";
import { enforceRateLimit } from "@/lib/api-helpers";

export const runtime = "nodejs";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
  ["image/avif", ".avif"],
]);

function safeName(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "image"
  );
}

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    enforceRateLimit(request, "admin-upload", 30, 60 * 60 * 1000);
    await requirePermission(PERMISSIONS.PRODUCTS_MANAGE);
    const form = await request.formData();
    const files = form.getAll("files").filter((v): v is File => v instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "No files uploaded." }, { status: 422 });
    }
    if (files.length > 10) {
      return NextResponse.json({ error: "Upload up to 10 images at a time." }, { status: 422 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "products");
    await mkdir(uploadDir, { recursive: true });

    const urls: string[] = [];
    for (const file of files) {
      const ext = ALLOWED.get(file.type);
      if (!ext) {
        return NextResponse.json(
          { error: `Unsupported file type: ${file.type || file.name}` },
          { status: 422 },
        );
      }
      if (file.size <= 0 || file.size > env.MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          {
            error: `Each image must be under ${Math.round(env.MAX_UPLOAD_BYTES / (1024 * 1024))}MB.`,
          },
          { status: 422 },
        );
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const base = safeName(path.parse(file.name).name);
      const filename = `${Date.now()}-${randomUUID().slice(0, 8)}-${base}${ext}`;
      await writeFile(path.join(uploadDir, filename), bytes);
      urls.push(`/uploads/products/${filename}`);
    }

    return NextResponse.json({ urls });
  } catch (error) {
    return errorResponse(error);
  }
}
