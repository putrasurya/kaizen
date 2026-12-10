// lib/sync-store.js's repo, in memory, for tests.
export function memoryRepo() {
  const rows = new Map();
  return {
    rows,
    async get(userId) {
      const row = rows.get(userId);
      return row ? structuredClone(row) : null;
    },
    async insert(userId, doc) {
      if (rows.has(userId)) return false;
      rows.set(userId, { doc: structuredClone(doc), rev: 1 });
      return true;
    },
    async update(userId, doc, rev) {
      const row = rows.get(userId);
      if (!row || row.rev !== rev) return false;
      rows.set(userId, { doc: structuredClone(doc), rev: rev + 1 });
      return true;
    },
  };
}
