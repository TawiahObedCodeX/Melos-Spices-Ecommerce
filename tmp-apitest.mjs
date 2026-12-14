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
    console.log("OK  ", label, JSON.stringify(r)?.slice(0, 300));
  } catch (e) {
    console.log("FAIL", label, "::", e?.message?.slice(0, 300));
  }
}

await tryIt("relation to-one lambda", () => P.where((p) => p.category.slug.eq("whole-spices")).select("id", "name").limit(1).all());
await tryIt("relation to-one object", () => P.where({ category: { slug: "whole-spices" } }).select("id", "name").limit(1).all());
await tryIt("OR + ilike", () => P.where((p) => or(p.name.ilike("%pepper%"), p.description.ilike("%pepper%"))).select("id", "name").limit(2).all());
await tryIt("not null", () => P.where((p) => p.compareAtPrice.isNotNull()).select("id").limit(1).all());
await tryIt("in list", () => P.where((p) => p.status.in(["ACTIVE"])).select("id").limit(1).all());
await tryIt("to-many some", () => P.where((p) => p.tags.some((t) => t.slug.eq("organic"))).select("id", "name").limit(1).all());
await tryIt("relation filter object shorthand nested", () => P.where({ tags: { some: { slug: "organic" } } }).select("id").limit(1).all());
await tryIt("include count filtered", () => db.orm.public.ProductCategory.include("products", (pr) => pr.where({ status: "ACTIVE" }).count()).where({ isActive: true }).limit(2).all());
await tryIt("select nested include", () => db.orm.public.ProductVariant.where({ isActive: true }).select("id", "name").include("inventory").limit(1).all());
await tryIt("include nested select", async () => P.select("id").include("category", (c) => c.select("name", "slug")).limit(1).all());
await tryIt("findUnique PK", () => P.whereUnique({ id: "nope" }).first());
await tryIt("compound unique where", () => db.orm.public.CartItem.where({ cartId: "x", variantId: "y" }).first());
await tryIt("first pk shorthand", () => P.first({ id: "nope" }));
await tryIt("avg aggregate", () => db.orm.public.ProductReview.aggregate((a) => ({ avg: a.avg("rating"), total: a.count() })));
await tryIt("groupBy having", () => db.orm.public.Product.groupBy("status").aggregate((a) => ({ n: a.count() })));
await tryIt("orderBy relation count", () => db.orm.public.ProductCategory.orderBy((c) => c.products.count().desc()).select("name").limit(2).all());
await tryIt("select with count alias combine", () => P.select("id").include("variants", (v) => v.count()).limit(1).all());

// write probes inside a transaction, rolled back
await tryIt("update increment", () =>
  db.transaction(async (tx) => {
    await tx.orm.public.Product.where({ id: "nope" }).update({ soldCount: { increment: 1 } });
    throw new Error("rollback");
  }).catch((e) => { if (e.message !== "rollback") throw e; return "rolled-back"; }),
);

await tryIt("update object nested create", () =>
  db.transaction(async (tx) => {
    await tx.orm.public.Order.where({ id: "nope" }).update({ status: "PAID" });
    throw new Error("rollback");
  }).catch((e) => { if (e.message !== "rollback") throw e; return "rolled-back"; }),
);

await tryIt("raw query", () => db.query(db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: "pg/int4@1" }).build()));

await db.close();
