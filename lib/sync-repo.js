import { and, eq, sql } from "drizzle-orm";
import { syncDocs, users } from "./db/schema";

// lib/sync-store.js's repo on a Drizzle Postgres database. Plain statements
// only (no transactions), so it works over Neon's HTTP driver.
export function drizzleSyncRepo(db) {
  return {
    async get(userId) {
      const [row] = await db.select({ doc: syncDocs.doc, rev: syncDocs.rev }).from(syncDocs).where(eq(syncDocs.userId, userId));
      return row ?? null;
    },
    async insert(userId, doc) {
      const rows = await db.insert(syncDocs).values({ userId, doc, rev: 1 }).onConflictDoNothing().returning({ rev: syncDocs.rev });
      return rows.length > 0;
    },
    async update(userId, doc, rev) {
      const rows = await db
        .update(syncDocs)
        .set({ doc, rev: sql`${syncDocs.rev} + 1`, updatedAt: sql`now()` })
        .where(and(eq(syncDocs.userId, userId), eq(syncDocs.rev, rev)))
        .returning({ rev: syncDocs.rev });
      return rows.length > 0;
    },
  };
}

// Called on every sign-in: creates the user, or refreshes their details.
export async function upsertUser(db, { id, email, name }) {
  await db
    .insert(users)
    .values({ id, email, name })
    .onConflictDoUpdate({ target: users.id, set: { email, name, lastSeenAt: sql`now()` } });
}
