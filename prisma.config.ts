import "dotenv/config";
import { defineConfig } from "prisma/config";
import { databaseUrl } from "./src/lib/database-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // `prisma generate` (run on install) needs no database, so only set the URL when it's configured.
  datasource: process.env.DATABASE_URL ? { url: databaseUrl() } : {},
});
