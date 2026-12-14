import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });
const P = db.orm.public.Product;

async function tryIt(label, fn) {
  try { const r = await fn(); console.log("OK  ", label, JSON.stringify(r)?.slice(0, 200)); }
  catch (e) { console.log("FAIL", label, "::", e?.message?.slice(0, 200)); }
}

await tryIt("nested orderBy boolean asc", () =>
  P.include("images", (i) => i.orderBy((img) => img.isPrimary.asc())).select("id").limit(1).all());

await tryIt("nested orderBy position", () =>
  P.include("images", (i) => i.orderBy((img) => img.position.asc())).select("id").limit(1).all());

await tryIt("nested orderBy array position+createdAt", () =>
  P.include("images", (i) => i.orderBy([(img) => img.position.asc(), (img) => img.createdAt.desc()])).select("id").limit(1).all());

await tryIt("top orderBy multikey incl desc", () =>
  P.orderBy([(p) => p.basePrice.asc(), (p) => p.name.asc()]).select("id").limit(1).all());

await tryIt("nested include inventory", () =>
  P.include("variants", (v) => v.where({ isActive: true }).orderBy((x) => x.price.asc()).include("inventory")).select("id").limit(1).all());

await tryIt("category include count + all", async () => {
  const rows = await db.orm.public.ProductCategory
    .where({ isActive: true, deletedAt: null })
    .orderBy([(c) => c.position.asc(), (c) => c.name.asc()])
    .include("products", (p) => p.where({ status: "ACTIVE", deletedAt: null }).count())
    .all();
  return rows.slice(0, 2).map((c) => ({ name: c.name, count: c.products }));
});

await tryIt("not null predicate", () =>
  P.where((p) => p.compareAtPrice.isNotNull()).select("id").limit(1).all());

await tryIt("nested reviews include user select", () =>
  P.include("reviews", (r) => r.where({ status: "APPROVED", deletedAt: null }).orderBy((x) => x.createdAt.desc()).limit(2).include("user", (u) => u.select("name"))).select("id").limit(1).all());

await db.close();
