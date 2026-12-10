// The server's side of sync: each user has one shared copy, and every save
// merges into it with the same engine the devices use (src/sync/engine.js).
// Merging is commutative and idempotent, so it doesn't matter which device
// saves first, and a save that's repeated changes nothing.
//
// `repo` hides the database (see lib/sync-repo.js):
//   get(userId)              -> { doc, rev } | null
//   insert(userId, doc)      -> true, or false if a row appeared meanwhile
//   update(userId, doc, rev) -> true, or false if `rev` isn't current anymore
import { emptyMeta, merge, toShared } from "../src/sync/engine";
import { isSyncDoc, SYNC_APP, SYNC_FORMAT } from "../src/sync/doc";

const ATTEMPTS = 5;

export class SyncStoreError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function loadDoc(repo, userId) {
  const row = await repo.get(userId);
  return row?.doc ?? null;
}

// Returns { status: "saved" } or { status: "other-epoch", epoch }: the server
// has data from another generation (see joining in src/sync/cycle.js), which
// the device must choose to join before its data goes in.
export async function saveDoc(repo, userId, incoming, now = () => new Date()) {
  if (!isSyncDoc(incoming)) throw new SyncStoreError("That isn't Kaizen sync data.", 400);
  if (incoming.format > SYNC_FORMAT) throw new SyncStoreError("This server needs an update for that data.", 400);

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const row = await repo.get(userId);
    const stored = row?.doc;
    if (stored && stored.epoch !== incoming.epoch) return { status: "other-epoch", epoch: stored.epoch };

    const base = stored ? { ...emptyMeta("server"), ...stored } : emptyMeta("server");
    const merged = merge(base, incoming);
    const doc = {
      app: SYNC_APP,
      format: SYNC_FORMAT,
      stateVersion: Math.max(stored?.stateVersion ?? 0, incoming.stateVersion),
      epoch: incoming.epoch,
      savedAt: now().toISOString(),
      ...toShared(merged),
    };
    const saved = row ? await repo.update(userId, doc, row.rev) : await repo.insert(userId, doc);
    if (saved) return { status: "saved" };
    // Another device saved in between: merge into its result instead.
  }
  throw new SyncStoreError("The server is busy. Try again in a moment.", 503);
}
