// Kaizen's sync API (app/api/sync): the user's shared copy, kept on the server.

export class AuthError extends Error {}

export class ServerError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(method, body) {
  let response;
  try {
    response = await fetch("/api/sync", {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // status 0: no connection (SyncProvider shows "offline").
    throw new ServerError("You're offline. Kaizen syncs again when you're back online.", 0);
  }
  if (response.status === 401) throw new AuthError("Signed out.");
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Not JSON: handled by the status below.
  }
  if (response.status === 409 && data?.status === "other-epoch") return data;
  if (!response.ok) throw new ServerError(data?.error ?? `Sync failed (${response.status}).`, response.status);
  return data;
}

// The shared copy, or null before anything was synced.
export async function loadDoc() {
  return (await request("GET")).doc ?? null;
}

// Merges this device's copy into the shared one. Returns { status: "saved" }
// or { status: "other-epoch" } (see lib/sync-store.js).
export async function saveDoc(doc) {
  return request("PUT", doc);
}
