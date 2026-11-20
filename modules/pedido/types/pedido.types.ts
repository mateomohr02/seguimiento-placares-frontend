import type { Linea } from "@/lib/linea";

export type PedidoEstado = "PENDIENTE" | "EN_PRODUCCION" | "FINALIZADO" | "ELIMINADO";

/** Módulo cuya partida nombra termolaminado pero TeoWin no manda a cortar piezas; suma al total del pedido. */
export interface ModuloSinCorte {
  id: string;
  modulo_id: number;
  descripcion: string;
  termo_despiece: number;
  termo_partida: number;
  termo_cantidad: number;
  termo_origen: "DESPIECE" | "PARTIDA" | "MANUAL";
  termo_resuelto_por: string;
  termo_resuelto_en: string;
}

export interface Pedido {
  id: string;
  codigo_pedido: string;
  referencia: string;
  nombreComercial: string;
  estado: PedidoEstado;
  lineas: Linea[];
  modulosCount: number;
  /** Total de piezas de termolaminado del pedido; null en órdenes viejas (no mostrar nada). */
  termo_total?: number | null;
  /** Módulos sin piezas de corte resueltos al cargar la orden (solo en el detalle del pedido). */
  modulos_sin_corte?: ModuloSinCorte[];
}

export interface PedidoConOrden extends Pedido {
  orden: { id: string; numeroOrdenCustom: string; descripcion: string };
}
