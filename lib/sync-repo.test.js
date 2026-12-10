// The Drizzle repo against a real Postgres (PGlite, in memory), set up with the
// same migrations as production (drizzle/).
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { eq } from 'drizzle-orm';
import * as schema from './db/schema';
import { drizzleSyncRepo, upsertUser } from './sync-repo';
import { loadDoc, saveDoc } from './sync-store';
import { emptyMeta, recordLocal, toShared } from '../src/sync/engine';
import { STATE_VERSION } from '../src/redux/store';

let db;
beforeAll(async () => {
  db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: './drizzle' });
});

const docFrom = (deviceId, journal) => ({
  app: 'kaizen-sync',
  format: 1,
  stateVersion: STATE_VERSION,
  epoch: 'e1',
  deviceId,
  ...toShared(recordLocal(emptyMeta(deviceId), { journal }, 1_000).meta),
});

test('users are created on sign-in and updated after', async () => {
  await upsertUser(db, { id: 'google:1', email: 'old@example.com', name: 'Putra' });
  await upsertUser(db, { id: 'google:1', email: 'new@example.com', name: 'Putra' });
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, 'google:1'));
  expect(rows).toHaveLength(1);
  expect(rows[0].email).toBe('new@example.com');
});

test('saves merge into one row, and a stale rev is refused', async () => {
  await upsertUser(db, { id: 'google:2', email: 'a@example.com', name: null });
  const repo = drizzleSyncRepo(db);
  expect(await loadDoc(repo, 'google:2')).toBeNull();
  await saveDoc(repo, 'google:2', docFrom('A', { '2026-10-01': 'a' }));
  await saveDoc(repo, 'google:2', docFrom('B', { '2026-10-02': 'b' }));

  const row = await repo.get('google:2');
  expect(row.rev).toBe(2);
  expect(Object.keys(row.doc.cells).filter((k) => k.includes('journal'))).toHaveLength(2);
  expect(await repo.update('google:2', row.doc, 1)).toBe(false);
  expect(await repo.insert('google:2', row.doc)).toBe(false);
});

test('a sync copy needs a user', async () => {
  await expect(drizzleSyncRepo(db).insert('google:nobody', docFrom('A', {}))).rejects.toThrow();
});
