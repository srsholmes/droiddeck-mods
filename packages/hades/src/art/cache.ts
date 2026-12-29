/** Finished pictures, kept in the page's own database so the large packages are read once per game version. */
export interface Cache {
  get(key: string): Promise<Blob | undefined>;
  put(key: string, picture: Blob): Promise<void>;
  /** Drops what an older version of the same package left behind. */
  dropOld(path: string, stamp: string): Promise<void>;
}

const wait = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

/** Falls back to nothing remembered when the database cannot be opened: the art is then read again each time. */
export async function openCache(): Promise<Cache> {
  try {
    const open = indexedDB.open("art", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("pictures");
    const db = await wait(open);
    const store = (mode: IDBTransactionMode) => db.transaction("pictures", mode).objectStore("pictures");
    return {
      get: (key) => wait(store("readonly").get(key)).catch(() => undefined),
      put: (key, picture) => wait(store("readwrite").put(picture, key)).then(() => {}),
      async dropOld(path, stamp) {
        const s = store("readwrite");
        for (const key of (await wait(s.getAllKeys())).map(String)) if (key.startsWith(path) && !key.startsWith(stamp)) s.delete(key);
      },
    };
  } catch (e) {
    console.warn(`[art] nothing will be remembered: ${e}`);
    return { get: async () => undefined, put: async () => {}, dropOld: async () => {} };
  }
}
