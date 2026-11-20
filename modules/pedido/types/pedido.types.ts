import type { Linea } from "@/lib/linea";

export type PedidoEstado = "PENDIENTE" | "EN_PRODUCCION" | "FINALIZADO" | "ELIMINADO";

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
}

export interface PedidoConOrden extends Pedido {
  orden: { id: string; numeroOrdenCustom: string; descripcion: string };
}
