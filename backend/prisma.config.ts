import "dotenv/config";
import { defineConfig } from "prisma/config";

// The real DATABASE_URL is supplied only in the local, untracked .env file.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
