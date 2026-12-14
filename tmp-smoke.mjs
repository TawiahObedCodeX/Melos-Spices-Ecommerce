import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import contractJson from "./src/prisma/contract.json" with { type: "json" };

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });

const products = await db.orm.public.Product
  .select("id", "name", "basePrice", "ratingAverage")
  .orderBy((p) => p.createdAt.desc())
  .limit(3)
  .all();
console.log("PRODUCTS", products);

const categories = await db.orm.public.ProductCategory
  .include("products", (p) => p.count())
  .where({ isActive: true })
  .limit(3)
  .all();
console.log("CATEGORIES", categories.map((c) => ({ name: c.name, products: c.products })));

const product = await db.orm.public.Product.where({ slug: products[0]?.slug }).first();
console.log("BY SLUG", product?.name);

const agg = await db.orm.public.Product.aggregate((a) => ({ total: a.count() }));
console.log("AGG", agg);

console.log("ENUM", db.nativeEnums.public.OrderStatus.values);

await db.close();
