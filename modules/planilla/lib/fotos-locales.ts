// Fotos de la planilla guardadas en el equipo (IndexedDB) hasta que el servidor confirma la subida: así no se pierden si la
// pestaña se cierra, se recarga o el navegador la descarta. Si IndexedDB no está disponible, todo falla en silencio y la app
// sigue como antes (fotos solo en memoria).

export interface FotoLocal {
  id: string;
  /** Planilla: estación de trabajo + tipo + fecha. */
  planilla: string;
  /** Id del ítem en el servidor o, si todavía no existe, `sesión:key` local. */
  fila: string;
  blob: Blob;
}

let conexion: Promise<IDBDatabase | null> | null = null;

function abrir(): Promise<IDBDatabase | null> {
  conexion ??= new Promise((ok) => {
    try {
      if (typeof indexedDB === "undefined") return ok(null);
      const req = indexedDB.open("planillas-fotos", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("fotos", { keyPath: "id" }).createIndex("planilla", "planilla");
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return conexion;
}

async function pedir<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await abrir();
  if (!db) return null;
  return new Promise((ok) => {
    try {
      const r = fn(db.transaction("fotos", modo).objectStore("fotos"));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
}

export const guardarFotoLocal = (f: FotoLocal) => pedir("readwrite", (s) => s.put(f));
export const borrarFotoLocal = (id: string) => pedir("readwrite", (s) => s.delete(id));
export const listarFotosLocales = async (planilla: string) => (await pedir<FotoLocal[]>("readonly", (s) => s.index("planilla").getAll(planilla))) ?? [];

export async function actualizarFilaLocal(id: string, fila: string) {
  const f = await pedir<FotoLocal | undefined>("readonly", (s) => s.get(id));
  if (f) await guardarFotoLocal({ ...f, fila });
}
