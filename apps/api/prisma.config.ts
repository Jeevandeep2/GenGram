import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../../.env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Prefer a direct PostgreSQL URL for migration commands. Runtime uses DATABASE_URL.
    url: process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL || "postgresql://gengram:gengram@127.0.0.1:5432/gengram?schema=public",
  },
});
