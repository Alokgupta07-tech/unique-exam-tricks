// Store generated batches only, scoped to the signed-in user, document and settings.
const memory = new Map();
const lifetime = 7 * 86400000;
export async function checkpoint(bytes, owner, mode, profile) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const key = JSON.stringify([
    "review-v2",
    owner,
    mode,
    profile.language,
    profile.exam,
    Array.from(new Uint8Array(digest)),
  ]);
  let database;
  try {
    database = await new Promise((resolve, reject) => {
      const req = indexedDB.open("uet-pdf-progress", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("progress");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
  } catch {
    /* Private browsing can restrict storage. */
  }
  function access(operation) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction("progress", "readwrite");
      const req = operation(tx.objectStore("progress"));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  if (database)
    await access((store) => {
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (row.value.expires < Date.now()) row.delete();
        row.continue();
      };
      return cursor;
    }).catch(() => {});
  const saved =
    memory.get(key) ||
    (await access((store) => store.get(key)).catch(() => null));
  return {
    entries: saved?.entries || [],
    end: saved?.end || 0,
    pending: saved?.pending,
    async write(entries, end, pending) {
      const state = { entries, end, pending, expires: Date.now() + lifetime };
      try {
        await access((store) => store.put(state, key));
        memory.delete(key);
        return true;
      } catch {
        memory.set(key, state);
        return false;
      }
    },
    async clear() {
      memory.delete(key);
      await access((store) => store.delete(key)).catch(() => {});
    },
    close() {
      database?.close();
    },
  };
}
