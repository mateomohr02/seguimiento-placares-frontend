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

/** Texto de la clasificación de un control para mostrar en pantalla («Sin modelo» si falta). */
export const clasificacionTexto = (c: { catalogo: keyof typeof ETIQUETA_CATALOGO | null; modelo: string | null; terminacion: keyof typeof ETIQUETA_TERMINACION | null; tipo: string | null }) =>
  [c.catalogo ? ETIQUETA_CATALOGO[c.catalogo] : "Sin catálogo", c.modelo ?? "Sin modelo", c.terminacion ? ETIQUETA_TERMINACION[c.terminacion] : "Sin terminación", c.tipo ?? "Sin tipo"].join(" · ");

/** Primer día que acepta un parte (igual que el backend, acceso-calidad.ts). */
export const FECHA_MINIMA_PARTE = "2020-01-01";
/** Fecha de parte aceptable: AAAA-MM-DD, desde 2020 y no posterior a hoy (evita años mal tipeados, p. ej. 0001). */
export const fechaParteValida = (f: string | undefined, hoy: string): f is string => !!f && /^\d{4}-\d{2}-\d{2}$/.test(f) && f >= FECHA_MINIMA_PARTE && f <= hoy;

// ---------- Detalle de módulos reclamados ----------
export const TIPOS_MODULO = ["ALACENA", "BAJO", "COLUMNA", "PLACA", "PLACARD", "OTRO"] as const;
export type TipoModulo = (typeof TIPOS_MODULO)[number];
export const ETIQUETA_TIPO_MODULO: Record<TipoModulo, string> = { ALACENA: "Alacena", BAJO: "Bajo", COLUMNA: "Columna", PLACA: "Placa", PLACARD: "Placard", OTRO: "Otro" };
// Acabados de módulos controlados y reclamados (diseño.md §23.25). PVC = termolaminado 3D.
export const ACABADOS_MODULO = ["MELAMINA", "MELAMINA_VIDRIO", "PVC", "PVC_VIDRIO", "ALUMINIO", "ALUMINIO_VIDRIO"] as const;
export type AcabadoModulo = (typeof ACABADOS_MODULO)[number];
export const ETIQUETA_ACABADO_MODULO = {
  MELAMINA: "Melamina",
  MELAMINA_VIDRIO: "Melamina con vidrio",
  PVC: "Termolaminado 3D",
  PVC_VIDRIO: "Termolaminado 3D con vidrio",
  ALUMINIO: "Marco de aluminio",
  ALUMINIO_VIDRIO: "Marco de aluminio con vidrio",
} as const;
// VIDRIO: valor viejo, reclasificado por la migración 20261211160100; si apareciera, era casi siempre vidrio con marco de aluminio.
export const ETIQUETA_TERMINACION = { ...ETIQUETA_ACABADO_MODULO, VIDRIO: ETIQUETA_ACABADO_MODULO.ALUMINIO_VIDRIO } as const;

/** «2 Alacena Melamina · 1 Bajo Termolaminado»: suma las cantidades por tipo y acabado, en orden de aparición. Sin filas: «Sin detalle». */
export function resumenDetalle(detalle: { cantidad: number; tipo: TipoModulo; acabado: AcabadoModulo }[]): string {
  const m = new Map<string, number>();
  for (const d of detalle) {
    const k = `${ETIQUETA_TIPO_MODULO[d.tipo]} ${ETIQUETA_ACABADO_MODULO[d.acabado]}`;
    m.set(k, (m.get(k) ?? 0) + d.cantidad);
  }
  return m.size ? [...m].map(([k, n]) => `${n} ${k}`).join(" · ") : "Sin detalle";
}
