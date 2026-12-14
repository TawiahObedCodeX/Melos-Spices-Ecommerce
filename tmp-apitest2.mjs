import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { and, or, not } from "@prisma/orm-postgres/orm-client";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });
const P = db.orm.public.Product;

async function tryIt(label, fn) {
  try {
    const r = await fn();
    console.log("OK  ", label, JSON.stringify(r)?.slice(0, 260));
  } catch (e) {
    console.log("FAIL", label, "::", e?.message?.slice(0, 260));
  }
}

await tryIt("to-one .some lambda", () => P.where((p) => p.category.some((c) => c.slug.eq("whole-spices"))).select("id", "name").limit(1).all());
await tryIt("to-one .some object", () => P.where((p) => p.category.some({ slug: "whole-spices" })).select("id", "name").limit(1).all());
await tryIt("to-many .some object", () => P.where((p) => p.tags.some({ slug: "organic" })).select("id").limit(1).all());
await tryIt("shorthand in", () => P.where({ id: { in: ["x"] } }).select("id").limit(1).all());
await tryIt("shorthand scalar + null", () => P.where({ status: "ACTIVE", deletedAt: null }).select("id").limit(1).all());

// do writes in a transaction and roll back
await tryIt("updateAll increment", () =>
  db.transaction(async (tx) => {
    const before = await tx.orm.public.Product.whereUnique({ id: "cmxeb9y7b001lcctl1fb81bsg" }).select("id", "soldCount").first();
    const n = await tx.orm.public.Product.where({ id: before.id }).updateAll((p, { fns }) => ({ soldCount: fns.raw`${p.soldCount} + ${1}`.returns("pg/int4@1") }));
    const after = await tx.orm.public.Product.whereUnique({ id: before.id }).select("id", "soldCount").first();
    throw Object.assign(new Error("rollback"), { data: { n, before: before.soldCount, after: after.soldCount } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("updateAndCount", () =>
  db.transaction(async (tx) => {
    const n = await tx.orm.public.Product.where({ id: "nope" }).updateAndCount({ soldCount: 0 });
    throw Object.assign(new Error("rollback"), { data: n });
  }).catch((e) => { if (e.data !== undefined) return e.data; throw e; }),
);

await tryIt("create nested relation create array", () =>
  db.transaction(async (tx) => {
    const u = await tx.orm.public.User.create({
      email: `x${Date.now()}@example.com`,
      passwordHash: "x",
      name: "Probe",
      roleId: (await tx.orm.public.Role.first()).id,
      addresses: (a) => a.create([{ label: "H", fullName: "N", phone: "p", line1: "l", city: "c", region: "r" }]),
    });
    throw Object.assign(new Error("rollback"), { data: { id: u.id, keys: Object.keys(u) } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("upsert", () =>
  db.transaction(async (tx) => {
    const r = await tx.orm.public.StoreSettings.upsert({ create: { id: "probe-settings" }, update: { codEnabled: true } }).select("id");
    throw Object.assign(new Error("rollback"), { data: r });
  }).catch((e) => { if (e.data !== undefined) return e.data; throw e; }),
);

await db.close();
