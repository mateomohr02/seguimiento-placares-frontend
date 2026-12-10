// Fechas y horas de Calidad: siempre en hora de Argentina (igual en el servidor y en el navegador, para no desfasar el render).
const ZONA = "America/Argentina/Buenos_Aires";

/** "2026-12-09T14:05:00Z" → "09/12/2026 11:05". */
export const formatoFechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

/** "2026-12-09T14:05:00Z" → "11:05". */
export const formatoHora = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false });

/** «1 módulo» / «3 módulos». */
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export const ETIQUETA_CATALOGO = { COCINAS: "Cocinas", PLACARES: "Placares" } as const;
export const ETIQUETA_TERMINACION = { MELAMINA: "Melamina", VIDRIO: "Vidrio", PVC: "PVC" } as const;

/** Texto de la clasificación de un control para mostrar en pantalla («Sin modelo» si falta). */
export const clasificacionTexto = (c: { catalogo: keyof typeof ETIQUETA_CATALOGO | null; modelo: string | null; terminacion: keyof typeof ETIQUETA_TERMINACION | null; tipo: string | null }) =>
  [c.catalogo ? ETIQUETA_CATALOGO[c.catalogo] : "Sin catálogo", c.modelo ?? "Sin modelo", c.terminacion ? ETIQUETA_TERMINACION[c.terminacion] : "Sin terminación", c.tipo ?? "Sin tipo"].join(" · ");

/** Primer día que acepta un parte (igual que el backend, acceso-calidad.ts). */
export const FECHA_MINIMA_PARTE = "2020-01-01";
/** Fecha de parte aceptable: AAAA-MM-DD, desde 2020 y no posterior a hoy (evita años mal tipeados, p. ej. 0001). */
export const fechaParteValida = (f: string | undefined, hoy: string): f is string => !!f && /^\d{4}-\d{2}-\d{2}$/.test(f) && f >= FECHA_MINIMA_PARTE && f <= hoy;
