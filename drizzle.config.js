import { defineConfig } from "drizzle-kit";

// npm run db:generate  — write a migration after changing lib/db/schema.js
// npm run db:migrate   — apply migrations to DATABASE_URL
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.js",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
