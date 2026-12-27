/** Keeps a character's song in this browser, so a reload doesn't lose it. It never leaves the computer. */
const open = () => new Promise<IDBDatabase>((yes, no) => { const r = indexedDB.open("dropcut", 1); r.onupgradeneeded = () => r.result.createObjectStore("songs"); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
async function ask<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) { const db = await open(); try { return await new Promise<T>((yes, no) => { const t = db.transaction("songs", mode), r = f(t.objectStore("songs")); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }
export const keepSong = (id: string, file: File) => ask("readwrite", (s) => s.put(file, id)).then(() => {}, () => {});
export const keptSong = (id: string) => ask<File | undefined>("readonly", (s) => s.get(id)).catch(() => undefined);
export const dropSong = (id: string) => ask("readwrite", (s) => s.delete(id)).then(() => {}, () => {});
