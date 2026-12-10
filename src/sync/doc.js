// The shared sync copy as it's sent to and kept on the server. Used on both
// sides, so it has no browser or server imports.
export const SYNC_APP = "kaizen-sync";
export const SYNC_FORMAT = 1;

const isPlainObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

export const isSyncDoc = (doc) =>
  isPlainObject(doc) &&
  doc.app === SYNC_APP &&
  Number.isInteger(doc.format) &&
  Number.isInteger(doc.stateVersion) &&
  typeof doc.epoch === "string" &&
  isPlainObject(doc.cells) &&
  isPlainObject(doc.records) &&
  isPlainObject(doc.deleted);
