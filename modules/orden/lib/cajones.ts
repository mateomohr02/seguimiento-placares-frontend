import type { ModuloDiferencia, OrdenPrevisualizada, ResolucionCajones, TermoOrigen } from "../types/orden.types";

/** Módulo con aviso de cajones: la partida trae un número distinto del despiece (diseño.md §24.4). */
export interface ItemCajones {
  clave: string;
  pedido: string;
  modulo_id: number;
  descripcion: string;
  cajones_despiece: number;
  cajones_partida: number;
  partida_texto: string | null;
}

/** Elección del usuario; `manual` es el texto tipeado. Sin elección vale el despiece. */
export interface EleccionCajones {
  origen: TermoOrigen;
  manual: string;
}
export type EleccionesCajones = Record<string, EleccionCajones | undefined>;

const clave = (pedido: string, moduloId: number) => `${pedido}|${moduloId}`;

const hayAviso = (m: ModuloDiferencia) => m.cajones_coincide === false && typeof m.cajones_partida === "number" && typeof m.cajones_despiece === "number";

/** Módulos con aviso de cajones de un pedido. */
export function itemsCajones(pedido: OrdenPrevisualizada["pedidos"][number]): ItemCajones[] {
  return pedido.modulos.filter(hayAviso).map((m) => ({
    clave: clave(pedido.codigo_pedido, m.modulo_id),
    pedido: m.pedido,
    modulo_id: m.modulo_id,
    descripcion: m.descripcion,
    cajones_despiece: m.cajones_despiece as number,
    cajones_partida: m.cajones_partida as number,
    partida_texto: m.partida_texto ?? null,
  }));
}

const ENTERO = /^\d+$/;

/** Cantidad manual válida (entero ≥ 0) o null. */
export const manualValido = (e: EleccionCajones) => (ENTERO.test(e.manual.trim()) ? Number(e.manual.trim()) : null);

/** Solo lo que se cambió (PARTIDA o MANUAL con número válido); lo demás queda en despiece. */
export function armarResolucionesCajones(preview: OrdenPrevisualizada, elecciones: EleccionesCajones): ResolucionCajones[] {
  const out: ResolucionCajones[] = [];
  for (const pedido of preview.pedidos) {
    for (const item of itemsCajones(pedido)) {
      const e = elecciones[item.clave];
      if (!e || e.origen === "DESPIECE") continue;
      if (e.origen === "PARTIDA") out.push({ pedido: item.pedido, modulo_id: item.modulo_id, origen: "PARTIDA" });
      else if (manualValido(e) !== null) out.push({ pedido: item.pedido, modulo_id: item.modulo_id, origen: "MANUAL", cantidad: manualValido(e) as number });
    }
  }
  return out;
}
