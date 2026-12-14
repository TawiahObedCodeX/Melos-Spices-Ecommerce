import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { and, or } from "@prisma/orm-postgres/orm-client";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });
const P = db.orm.public.Product;

async function tryIt(label, fn) {
  try { const r = await fn(); console.log("OK  ", label, JSON.stringify(r)?.slice(0, 220)); }
  catch (e) { console.log("FAIL", label, "::", e?.message?.slice(0, 220)); }
}

await tryIt("orderBy array", () =>
  P.orderBy([(p) => p.createdAt.desc(), (p) => p.name.asc()]).select("id", "name").limit(2).all());

await tryIt("chained include + orderBy + offset + limit", () =>
  P.where({ status: "ACTIVE", deletedAt: null })
    .include("images", (i) => i.orderBy([(img) => img.isPrimary.desc(), (img) => img.position.asc()]))
    .include("category", (c) => c.select("name", "slug"))
    .include("variants", (v) => v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory"))
    .include("tags", (t) => t.select("name", "slug"))
    .orderBy((p) => p.createdAt.desc())
    .offset(0).limit(1).all());

await tryIt("relation some + and price gte/lte", () =>
  P.where((p) => p.variants.some((v) => and(v.isActive.eq(true), v.price.gte(10), v.price.lte(100))))
    .select("id", "name").limit(1).all());

await tryIt("object shorthand price gte", () =>
  P.where((p) => p.variants.some({ isActive: true, price: { gte: 10, lte: 100 } }))
    .select("id", "name").limit(1).all());

await tryIt("and multiple where", () =>
  P.where((p) => or(p.name.ilike("%pepper%"), p.description.ilike("%pepper%")))
    .where((p) => or(p.compareAtPrice.isNotNull(), p.variants.some({ compareAtPrice: { not: null } })))
    .select("id", "name").limit(2).all());

await tryIt("aggregate min max", () =>
  db.orm.public.ProductVariant.where({ isActive: true }).aggregate((a) => ({ min: a.min("price"), max: a.max("price") })));

await tryIt("category include count map", async () => {
  const rows = await db.orm.public.ProductCategory
    .where({ isActive: true, deletedAt: null })
    .orderBy([(c) => c.position.asc(), (c) => c.name.asc()])
    .include("products", (p) => p.where({ status: "ACTIVE", deletedAt: null }).count());
  return rows.slice(0, 2).map((c) => ({ name: c.name, count: c.products }));
});

await db.close();
