// One sync: read the shared copy from the server, merge it into this device,
// apply the result here, and send this device's copy to the server, which
// merges it into the shared one (lib/sync-store.js). Safe to repeat and safe
// to interrupt: merging is idempotent, so a sync cut off halfway is simply
// finished by the next one.
import { isSyncDoc, SYNC_APP, SYNC_FORMAT } from "./doc";
import { emptyMeta, merge, preferLarger, toShared } from "./engine";

export { SYNC_APP, SYNC_FORMAT };

export const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export class SyncSpaceError extends Error {}

// `server` is src/sync/server.js: loadDoc() and saveDoc(doc).
// `local` is this device:
//   meta()                    its sync copy, up to date with the app state
//   hasData()                 whether the app has anything in it yet
//   keepCopy()                save the app data aside; false if it couldn't
//   commit(meta, { base, joined })
//                             show the merged data. `base` is what meta()
//                             returned: changes made here since then are kept
//                             on top (merged, or laid on with applyChanges
//                             when `joined`, as the result isn't built on base).
// `join` is the user's answer when this device and the server both have data
// and haven't synced together before: "server" (use the server's) or
// "combine".
//
// Returns { status: "synced" | "needs-choice" | "update-app" }.
export async function syncOnce({ server, local, stateVersion, join = null, retried = false }) {
  const base = local.meta();
  const stored = await server.loadDoc();
  if (stored && isSyncDoc(stored) && (stored.format > SYNC_FORMAT || stored.stateVersion > stateVersion)) {
    return { status: "update-app" };
  }

  // The server's data belongs to one generation (its epoch), set by the first
  // device that synced. A device from another generation (or none yet) joins
  // it, choosing what happens to its own data if it has any.
  const remote = stored && isSyncDoc(stored) ? { ...toShared({ ...emptyMeta("server"), ...stored }), epoch: stored.epoch } : null;

  let meta = base;
  let joining = false;
  if (remote && base.epoch !== remote.epoch) {
    const hasData = local.hasData();
    if (hasData && !join) return { status: "needs-choice" };
    if (hasData && !local.keepCopy()) {
      throw new SyncSpaceError("There isn't room on this device to keep a copy of its data first. Download a backup, then try again.");
    }
    // Joining isn't built on `base` (the server's data, or counts adjusted by
    // "combine"), so changes made during the sync are laid on top separately.
    joining = true;
    meta = !hasData || join === "server" ? { ...emptyMeta(base.deviceId), clock: base.clock } : preferLarger(base, remote);
    meta = { ...merge(meta, remote), epoch: remote.epoch };
  } else if (remote) {
    meta = merge(base, remote);
  } else if (!base.epoch) {
    meta = { ...base, epoch: newId() };
  }
  local.commit(meta, { base, joined: joining });

  const result = await server.saveDoc({
    app: SYNC_APP,
    format: SYNC_FORMAT,
    stateVersion,
    epoch: meta.epoch,
    deviceId: base.deviceId,
    ...toShared(meta),
  });
  if (result?.status === "other-epoch") {
    // Another device set up sync at the same moment and got there first:
    // run again, which joins its generation (or asks, if there's data here).
    if (retried) throw new Error("Sync couldn't finish. Try again.");
    return syncOnce({ server, local, stateVersion, join, retried: true });
  }
  return { status: "synced" };
}
