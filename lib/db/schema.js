import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Someone who signed in. `id` is "google:<Google account id>", which stays the
// same even if they change their email address.
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email"),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

// Each user's shared sync copy: every device's changes merged together (see
// src/sync/engine.js). `rev` goes up with every save, so two saves landing at
// once can't overwrite each other (see lib/sync-store.js).
export const syncDocs = pgTable("sync_docs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  doc: jsonb("doc").notNull(),
  rev: integer("rev").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
