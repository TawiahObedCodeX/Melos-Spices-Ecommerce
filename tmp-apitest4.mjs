import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });

async function tryIt(label, fn) {
  try { const r = await fn(); console.log("OK  ", label, JSON.stringify(r)?.slice(0, 260)); }
  catch (e) { console.log("FAIL", label, "::", e?.message?.slice(0, 260)); }
}

const role = await db.orm.public.Role.first();

await tryIt("create array of rows", () =>
  db.transaction(async (tx) => {
    const r = await tx.orm.public.Notification.create([
      { userId: (await tx.orm.public.User.first()).id, channel: "IN_APP", status: "PENDING", title: "p1", body: "b" },
      { userId: (await tx.orm.public.User.first()).id, channel: "IN_APP", status: "PENDING", title: "p2", body: "b" },
    ]);
    throw Object.assign(new Error("rb"), { data: Array.isArray(r) ? r.length : typeof r });
  }).catch((e) => { if (e.data !== undefined) return e.data; throw e; }),
);

await tryIt("upsert with where(unique)", () =>
  db.transaction(async (tx) => {
    const shop = await tx.orm.public.ShippingMethod.first();
    if (!shop) return "none";
    const r = await tx.orm.public.Shipment.where({ orderId: shop.id }).upsert({
      create: { orderId: shop.id, status: "PENDING", trackingNumber: "T" },
      update: { status: "PENDING" },
    });
    throw Object.assign(new Error("rb"), { data: { has: !!r } });
  }).catch((e) => { if (e.data) return e.data; throw e; }),
);

await tryIt("upsert select then await", () =>
  db.transaction(async (tx) => {
    const r = await tx.orm.public.StoreSettings.where({ id: "probe" }).select("id").upsert({
      create: { id: "probe" },
      update: { codEnabled: true },
    });
    throw Object.assign(new Error("rb"), { data: r });
  }).catch((e) => { if (e.data !== undefined) return e.data; throw e; }),
);

await tryIt("select _count relation", () =>
  db.orm.public.ProductCategory.select("id", "name").include("products", (p) => p.count()).limit(1).all(),
);

await db.close();
