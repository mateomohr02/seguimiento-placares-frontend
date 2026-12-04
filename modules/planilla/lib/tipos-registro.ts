import type { TipoRegistro } from "../types/planilla.types";

// Tipos de registro de las planillas de Termolaminado (diseño.md §14.14). Al agregar un registro nuevo se elige el tipo;
// «Anterior» solo existe en los registros que ya estaban antes del cambio.

/** Los que se pueden elegir en un registro nuevo, en el orden en que se muestran. */
export const TIPOS_NUEVOS = ["PEDIDO", "REPROCESO", "RECLAMO", "MUESTRAS", "CANTOS"] as const satisfies readonly TipoRegistro[];

export const ETIQUETA_TIPO: Record<TipoRegistro, string> = {
  PEDIDO: "Pedido",
  REPROCESO: "Reproceso",
  RECLAMO: "Reclamo",
  MUESTRAS: "Muestras",
  CANTOS: "Cantos",
  ANTERIOR: "Anterior",
};

export const AYUDA_TIPO: Record<TipoRegistro, string> = {
  PEDIDO: "Piezas de un pedido cargado en la app",
  REPROCESO: "Se vuelve a hacer un pedido cargado",
  RECLAMO: "Código HT-…",
  MUESTRAS: "Sin pedido, solo piezas",
  CANTOS: "Código libre, con hora de inicio y fin",
  ANTERIOR: "Registro anterior al cambio",
};

/** Colores de la etiqueta de cada tipo (se ve a simple vista en la planilla y en los registros). */
export const CLASE_TIPO: Record<TipoRegistro, string> = {
  PEDIDO: "bg-primary/10 text-primary border-primary/30",
  REPROCESO: "bg-amber-500/15 text-amber-800 border-amber-500/40 dark:text-amber-300",
  RECLAMO: "bg-destructive/10 text-destructive border-destructive/30",
  MUESTRAS: "bg-sky-500/15 text-sky-800 border-sky-500/40 dark:text-sky-300",
  CANTOS: "bg-violet-500/15 text-violet-800 border-violet-500/40 dark:text-violet-300",
  ANTERIOR: "bg-muted text-muted-foreground border-border",
};

const RECLAMO_RE = /^HT-\d+$/;
export const esReclamoValido = (codigo: string) => RECLAMO_RE.test(codigo);

/** «HT-1234» → «1234»; lo que se escribe en el campo de un reclamo (solo números, el «HT-» ya está puesto). */
export const digitosDeReclamo = (codigo: string) => codigo.replace(/^HT-?/i, "").replace(/\D/g, "").slice(0, 10);
export const codigoDeReclamo = (digitos: string) => (digitos ? `HT-${digitos}` : "");

/** El tipo tiene un pedido elegido de una lista (con tope o con búsqueda en los cargados). */
export const eligePedido = (t: TipoRegistro | null) => t === "PEDIDO" || t === "REPROCESO";
/** El tipo lleva cantidad de piezas. */
export const llevaCantidad = (t: TipoRegistro | null) => t !== "CANTOS";
