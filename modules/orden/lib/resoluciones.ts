import type {
  ModuloDiferencia,
  ModuloSinPiezas,
  OrdenPrevisualizada,
  PedidoPrevisualizado,
  ResolucionTermo,
  TermoOrigen,
} from "../types/orden.types";

/** Módulo a resolver en pantalla (con diferencia o sin piezas de corte). */
export interface ItemResolver {
  clave: string;
  pedido: string;
  modulo_id: number;
  descripcion: string;
  termo_despiece: number;
  termo_partida: number;
  sinPiezas: boolean;
  oculto3d: boolean;
}

/** Elección de quien carga para un módulo. `manual` es el texto tipeado. */
export interface Eleccion {
  origen: TermoOrigen;
  manual: string;
}

export type Elecciones = Record<string, Eleccion | undefined>;

export const claveItem = (pedido: string, moduloId: number) => `${pedido}|${moduloId}`;

function deDiferencia(m: ModuloDiferencia): ItemResolver {
  return {
    clave: claveItem(m.pedido, m.modulo_id),
    pedido: m.pedido,
    modulo_id: m.modulo_id,
    descripcion: m.descripcion,
    termo_despiece: m.termo_despiece,
    termo_partida: m.termo_partida,
    sinPiezas: false,
    oculto3d: m.oculto_3d === true,
  };
}

function deSinPiezas(m: ModuloSinPiezas): ItemResolver {
  return {
    clave: claveItem(m.pedido, m.modulo_id),
    pedido: m.pedido,
    modulo_id: m.modulo_id,
    descripcion: m.descripcion,
    termo_despiece: m.termo_despiece ?? 0,
    termo_partida: m.termo_partida,
    sinPiezas: true,
    oculto3d: m.oculto_3d === true,
  };
}

/** Módulos que requieren decisión en un pedido: los que no coinciden más los sin piezas de corte. */
export function itemsAResolver(pedido: PedidoPrevisualizado): ItemResolver[] {
  const items = [
    ...pedido.modulos.filter((m) => m.coincide === false).map(deDiferencia),
    ...(pedido.modulos_sin_piezas ?? []).map(deSinPiezas),
  ];
  // Por si un mismo módulo llegara en las dos listas: se queda el marcado sin piezas.
  return [...new Map(items.map((i) => [i.clave, i])).values()];
}

export const todosLosItems = (preview: OrdenPrevisualizada) => preview.pedidos.flatMap(itemsAResolver);

const ENTERO = /^\d+$/;

/** Cantidad elegida, o null si todavía no se resolvió (o el manual no es un entero ≥ 0). */
export function cantidadElegida(item: ItemResolver, eleccion: Eleccion | undefined): number | null {
  if (!eleccion) return null;
  if (eleccion.origen === "DESPIECE") return item.termo_despiece;
  if (eleccion.origen === "PARTIDA") return item.termo_partida;
  const texto = eleccion.manual.trim();
  return ENTERO.test(texto) ? Number(texto) : null;
}

/**
 * Total de termolaminado del pedido con lo elegido hasta ahora: el despiece del pedido, cambiando cada módulo con
 * diferencia por su cantidad elegida. Los que faltan resolver no suman cambio (quedan con su despiece).
 */
export function totalPedido(pedido: PedidoPrevisualizado, elecciones: Elecciones): number {
  let total = pedido.termo_despiece;
  for (const item of itemsAResolver(pedido)) {
    const cantidad = cantidadElegida(item, elecciones[item.clave]);
    if (cantidad !== null) total += cantidad - item.termo_despiece;
  }
  return total;
}

/** Resoluciones para el POST, o null si falta resolver alguno. */
export function armarResoluciones(preview: OrdenPrevisualizada, elecciones: Elecciones): ResolucionTermo[] | null {
  const resoluciones: ResolucionTermo[] = [];
  for (const item of todosLosItems(preview)) {
    const eleccion = elecciones[item.clave];
    const cantidad = cantidadElegida(item, eleccion);
    if (!eleccion || cantidad === null) return null;
    resoluciones.push({ pedido: item.pedido, modulo_id: item.modulo_id, origen: eleccion.origen, cantidad });
  }
  return resoluciones;
}
