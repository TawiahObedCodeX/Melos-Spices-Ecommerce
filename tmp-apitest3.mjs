import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });

async function tryIt(label, fn) {
  try {
    const r = await fn();
    console.log("OK  ", label, JSON.stringify(r)?.slice(0, 300));
  } catch (e) {
    console.log("FAIL", label, "::", e?.message?.slice(0, 300));
  }
}

await tryIt("update nested create callback", () =>
  db.transaction(async (tx) => {
    const o = await tx.orm.public.Order.first();
    if (!o) return "no order";
    const r = await tx.orm.public.Order.whereUnique({ id: o.id }).update({
      status: o.status,
      statusHistory: (h) => h.create([{ toStatus: o.status, note: "probe" }]),
    });
    throw Object.assign(new Error("rollback"), { data: { has: !!r, keys: Object.keys(r ?? {}) } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("update nested create object-style", () =>
  db.transaction(async (tx) => {
    const o = await tx.orm.public.Order.first();
    const r = await tx.orm.public.Order.whereUnique({ id: o.id }).update({
      statusHistory: { create: { toStatus: o.status } },
    });
    throw Object.assign(new Error("rollback"), { data: { has: !!r } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("delete returns row + deleteAndCount", () =>
  db.transaction(async (tx) => {
    const a = await tx.orm.public.Address.where({ label: "__probe__" }).first();
    const d = await tx.orm.public.Address.where({ label: "__probe__" }).delete();
    const n = await tx.orm.public.Address.where({ label: "__probe__" }).deleteAndCount();
    throw Object.assign(new Error("rollback"), { data: { d: d?.label ?? null, n } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("update returns row", () =>
  db.transaction(async (tx) => {
    const o = await tx.orm.public.Order.first();
    const r = await tx.orm.public.Order.whereUnique({ id: o.id }).update({ notes: o.notes });
    throw Object.assign(new Error("rollback"), { data: { has: !!r, notes: r?.notes ?? null } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("select + upsert", () =>
  db.transaction(async (tx) => {
    const r = await tx.orm.public.StoreSettings.select("id", "codEnabled").upsert({
      create: { id: "probe-settings", codEnabled: true },
      update: { codEnabled: true },
    });
    throw Object.assign(new Error("rollback"), { data: r });
  }).catch((e) => { if (e.data !== undefined) return e.data; throw e; }),
);

await tryIt("raw update returning affectedRows", async () => {
  const plan = db.raw.sql`UPDATE "Product" SET "soldCount" = "soldCount" + ${1} WHERE "id" = ${"nope"}`.affectedCount().build();
  return db.execute(plan);
});

await db.close();
