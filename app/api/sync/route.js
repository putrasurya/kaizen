import { auth } from "../../../auth";
import { getDb } from "../../../lib/db";
import { drizzleSyncRepo } from "../../../lib/sync-repo";
import { loadDoc, saveDoc, SyncStoreError } from "../../../lib/sync-store";

export const dynamic = "force-dynamic";

// Years of timers, habits and journal entries stay well under this.
const MAX_BYTES = 5 * 1024 * 1024;

const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function userId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

// The user's shared sync copy, or { doc: null } before their first sync.
export async function GET() {
  const id = await userId();
  if (!id) return json({ error: "Sign in to sync." }, 401);
  return json({ doc: await loadDoc(drizzleSyncRepo(getDb()), id) });
}

// Merges this device's copy into the user's shared copy.
export async function PUT(request) {
  const id = await userId();
  if (!id) return json({ error: "Sign in to sync." }, 401);

  const text = await request.text();
  if (text.length > MAX_BYTES) return json({ error: "That's more data than sync takes." }, 413);
  let incoming;
  try {
    incoming = JSON.parse(text);
  } catch {
    return json({ error: "That isn't Kaizen sync data." }, 400);
  }

  try {
    const result = await saveDoc(drizzleSyncRepo(getDb()), id, incoming);
    if (result.status === "other-epoch") return json(result, 409);
    return json(result);
  } catch (error) {
    if (error instanceof SyncStoreError) return json({ error: error.message }, error.status);
    throw error;
  }
}
