import "dotenv/config";
import { defineConfig } from "prisma/config";

// CLI uses DATABASE_URL for `prisma db pull` / `prisma generate`.
// Do not run migrations or db push against the course's shared DB.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
