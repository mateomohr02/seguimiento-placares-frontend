import type { Linea } from "@/lib/linea";

export type OrdenEstado = "PENDIENTE" | "EN_PROCESO" | "LISTA" | "ELIMINADO";

export interface Orden {
  id: string;
  codigoOrdenFabricacion: number;
  numeroOrdenCustom: string;
  descripcion: string;
  estado: OrdenEstado;
  lineas: Linea[];
  creado_en: string;
  archivada_en: string | null;
  pedidosCount: number;
  codigosPedido: string[];
}

// --- Carga de una orden en dos pasos (previsualizar → cargar con resoluciones) ---

export type TermoOrigen = "DESPIECE" | "PARTIDA" | "MANUAL";

/** Módulo con diferencia entre el despiece de TeoWin y la partida (termolaminado). */
export interface ModuloDiferencia {
  pedido: string;
  modulo_id: number;
  descripcion: string;
  termo_despiece: number;
  termo_partida: number;
  /** false = hay que resolverlo. */
  coincide?: boolean;
}

/** Módulo que la partida dice termolaminado pero TeoWin no manda a cortar (despiece 0). */
export interface ModuloSinPiezas {
  pedido: string;
  modulo_id: number;
  descripcion: string;
  termo_despiece?: number;
  termo_partida: number;
}

export interface PedidoPrevisualizado {
  codigo_pedido: string;
  referencia: string;
  nombreComercial: string;
  termo_despiece: number;
  termo_partida: number;
  coincide: boolean;
  modulos: ModuloDiferencia[];
  modulos_sin_piezas?: ModuloSinPiezas[];
}

export interface OrdenPrevisualizada {
  codigoOrdenFabricacion: number;
  numeroOrdenCustom: string;
  descripcion: string;
  hayDiferencias: boolean;
  pedidos: PedidoPrevisualizado[];
}

export interface ResolucionTermo {
  pedido: string;
  modulo_id: number;
  origen: TermoOrigen;
  cantidad: number;
}

export interface PendienteResolucion {
  pedido: string;
  modulo_id: number;
  descripcion?: string;
  termo_despiece?: number;
  termo_partida?: number;
}
