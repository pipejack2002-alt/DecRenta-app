/**
 * DeclaraPro 210 - Sistema de Persistencia Segura y Base de Datos Local (IndexedDB)
 *
 * Reutiliza una sola conexión IDBDatabase por pestaña y aplica debounce para
 * evitar saturar el hilo principal al escribir en campos del formulario.
 */

const DB_NAME = "DeclaraPro_Database_v1";
const STORE_NAME = "client_snapshots";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      dbPromise = null;
      reject(new Error("IndexedDB no soportado en este entorno."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

/**
 * Guarda inmediatamente una copia de seguridad en IndexedDB.
 */
export async function saveSnapshotToIdb(key: string, value: unknown): Promise<boolean> {
  const existingTimer = pendingTimers.get(key);
  if (existingTimer) {
    clearTimeout(existingTimer);
    pendingTimers.delete(key);
  }
  try {
    const db = await openDB();
    return await new Promise<boolean>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const record = {
        key,
        value,
        savedAt: new Date().toISOString(),
      };
      const request = store.put(record);
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("[IndexedDB Backup] No se pudo guardar snapshot:", err);
    return false;
  }
}

/**
 * Programa un guardado con debounce para agrupar escrituras rápidas al teclear.
 */
export function scheduleSnapshotToIdb(
  key: string,
  getValue: () => unknown,
  delayMs = 600,
): void {
  const existing = pendingTimers.get(key);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    pendingTimers.delete(key);
    void saveSnapshotToIdb(key, getValue());
  }, delayMs);
  pendingTimers.set(key, timer);
}

/**
 * Recupera una copia de seguridad de IndexedDB.
 */
export async function getSnapshotFromIdb<T = unknown>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(key);
      request.onsuccess = () => {
        const result = request.result as { value?: T } | undefined;
        resolve(result?.value !== undefined ? result.value : null);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("[IndexedDB Backup] No se pudo leer snapshot:", err);
    return null;
  }
}
