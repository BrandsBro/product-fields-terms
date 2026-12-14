import { PrismaClient } from "@prisma/client";

const options = {};
if (process.env.DATABASE_URL) {
  const url = new URL(process.env.DATABASE_URL);
  // Keep rolling deploys from exhausting the database's connection pool.
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", "3");
  }
  options.datasourceUrl = url.toString();
}

const prisma = global.prismaGlobal ?? new PrismaClient(options);

if (process.env.NODE_ENV !== "production") {
  global.prismaGlobal = prisma;
}

export default prisma;
