import type { TipoArmado, TipoRegistro } from "../types/armado.types";

export const TIPOS_ARMADO: TipoArmado[] = ["ALACENA", "BAJO", "COLUMNA", "ESPECIAL", "CAJONERA", "CAJONERA_PLACARD", "OTRO"];
export const ETIQUETA_TIPO_ARMADO: Record<TipoArmado, string> = {
  ALACENA: "Alacena",
  BAJO: "Bajo",
  COLUMNA: "Columna",
  ESPECIAL: "Especial",
  CAJONERA: "Cajonera",
  CAJONERA_PLACARD: "Cajonera placard",
  OTRO: "Otros (no se arma)",
};
export const ETIQUETA_TIPO_REGISTRO: Record<TipoRegistro, string> = { NORMAL: "Pedido", REPROCESO: "Reproceso", RECLAMO: "Reclamo", OTRO: "Otro" };

/** Colores de las series por tipo de armado (el texto de la leyenda siempre acompaña: no dependen solo del color). */
export const COLOR_TIPO_ARMADO: Record<TipoArmado, string> = {
  ALACENA: "var(--chart-1)",
  BAJO: "var(--chart-4)",
  COLUMNA: "var(--chart-3)",
  ESPECIAL: "#8e5bd6",
  CAJONERA: "#c79100",
  CAJONERA_PLACARD: "#0f9bb0",
  OTRO: "#a3a3a3",
};

/** «14:30» + fecha → ISO con hora de Argentina (UTC−3, sin horario de verano). */
export const aIsoArgentina = (fecha: string, hhmm: string) => `${fecha}T${hhmm}:00-03:00`;

/** «1 h 20 min» / «45 min». */
export const formatoDuracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

/** Texto del tipo de un registro para listas: «Reclamo HT-123», «Reproceso · 3 piezas»… */
export function resumenRegistro(r: { tipo: TipoRegistro; pedido_codigo: string | null; id_escena: number | null; codigo_reclamo: string | null; observaciones: string | null }): string {
  if (r.tipo === "RECLAMO") return `Reclamo ${r.codigo_reclamo ?? ""}`.trim();
  if (r.tipo === "OTRO") return "Otro";
  return `${r.pedido_codigo ?? "—"} · Módulo ${r.id_escena ?? "—"}`;
}
