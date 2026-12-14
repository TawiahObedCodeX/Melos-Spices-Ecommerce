import "server-only";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "@/prisma/contract";
import contractJson from "@/prisma/contract.json" with { type: "json" };
import { env } from "@/lib/env";

export const contract = contractFromJson<Contract>(contractJson);

function createDb() {
  return postgres({
    contract,
    url: env.DATABASE_URL,
  });
}

type Prisma8Client = ReturnType<typeof createDb>;

const globalForPrisma = globalThis as unknown as {
  prisma8?: Prisma8Client;
};

export const db = globalForPrisma.prisma8 ?? createDb();

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma8 = db;
}
