// Calidad: Parte diario de Fin de línea — espejo de los DTOs de /api/calidad (diseño.md §23.7).
import type { AcabadoModulo, TipoModulo } from "../lib/formato";
export type Catalogo = "COCINAS" | "PLACARES";
export type Terminacion = AcabadoModulo | "VIDRIO";

export interface Clasificacion {
  catalogo: Catalogo | null;
  modelo: string | null;
  terminacion: Terminacion | null;
  tipo: string | null;
  es_accesorio: boolean;
}

export interface ControlDTO extends Clasificacion {
  id: string;
  pedido_codigo: string;
  id_escena: number;
  pedido_id: string | null;
  modulo_id: string | null;
  en_app: boolean;
  origen: "QR" | "PIEZA" | "MANUAL";
  cliente: string | null;
  descripcion: string;
  controlado_en: string;
  controlado_por: string;
  cancelado_en: string | null;
  cancelado_por: string | null;
  motivo_cancelacion: string | null;
}

/** Partida del módulo (sin precios). */
export interface PartidaDTO {
  titulo: string | null;
  descripcion: string;
  referencia: string;
  capitulo: string | null;
  unidades: number;
  largo: number | null;
  alto: number | null;
  profundidad: number | null;
}

export interface PedidoTerminadoDTO {
  id: string;
  pedido_codigo: string;
  pedido_id: string | null;
  cliente: string | null;
  confirmado_en: string;
  confirmado_por: string;
  anulado_en: string | null;
}

/** Un módulo de la modulación del pedido, con su control vigente (si lo tiene). */
export interface ModuloListaDTO {
  modulo_id: string;
  id_escena: number;
  descripcion: string;
  tipo: string | null;
  es_accesorio: boolean;
  largo: number | null;
  alto: number | null;
  profundidad: number | null;
  /** Controlado: estado (y color) de la estación que lo controló; la hora y quién no se exponen acá (§23.12). */
  control: { id: string; estado: string; color: string | null } | null;
}

/** Accesorios iguales (misma descripción y medidas) agrupados con su contador. */
export interface AccesorioGrupoDTO {
  descripcion: string;
  largo: number | null;
  alto: number | null;
  profundidad: number | null;
  total: number;
  controlados: number;
  ids_escena: number[];
}

export interface AvanceDTO {
  pedido_codigo: string;
  pedido_id: string | null;
  cliente: string | null;
  en_app: boolean;
  modulos: { total: number; controlados: number };
  accesorios: { total: number; controlados: number };
  por_tipo: { tipo: string | null; total: number; controlados: number; ultimo_control: string | null }[];
  pendientes: { modulo_id: string; id_escena: number; descripcion: string; tipo: string | null; es_accesorio: boolean }[];
  controles: ControlDTO[];
  terminado: PedidoTerminadoDTO | null;
  proponer_terminar: boolean;
  /** Todos los módulos del pedido ordenados por ID (§23.11). Puede faltar si el backend es anterior. */
  modulos_lista?: ModuloListaDTO[];
  accesorios_grupos?: AccesorioGrupoDTO[];
}

export interface EscaneoDTO {
  resultado: "CONTROLADO" | "YA_CONTROLADO";
  control: ControlDTO;
  partida: PartidaDTO | null;
  avance: AvanceDTO | null;
}

export interface ReclamoModuloDTO {
  id: string;
  cantidad: number;
  tipo: TipoModulo;
  acabado: AcabadoModulo;
  modelo: string | null;
  id_escena: number | null;
  descripcion: string | null;
  capitulo: string | null;
}

/** Pedido de TeoWin traído para armar el detalle de un reclamo (GET reclamos/pedido-teowin/:codigo). */
export interface PedidoTeowinReclamo {
  pedido_codigo: string;
  cliente: string | null;
  modulos: Omit<ReclamoModuloDTO, "id">[];
}

export interface ReclamoDTO {
  id: string;
  codigo: string;
  /** Pedido que se creó en TeoWin para volver a cortar piezas (no es el pedido original). */
  pedido_recorte: string | null;
  /** Total: suma de las cantidades del detalle. */
  modulos: number;
  /** Los reclamos viejos vienen sin detalle. */
  detalle: ReclamoModuloDTO[];
  observaciones: string | null;
  creado_en: string;
  creado_por: string;
}

export interface OperarioParteDTO {
  usuario_id: string | null;
  nombre: string;
  bloqueado: boolean;
  tildado: boolean;
}

export interface ParteDTO {
  id: string | null;
  estacion: { id: string; nombre: string };
  fecha: string;
  observaciones: string | null;
  version: string | null;
  operarios: OperarioParteDTO[];
  controles: ControlDTO[];
  pedidos_terminados: PedidoTerminadoDTO[];
  reclamos: ReclamoDTO[];
  /** Es operario de una estación con Fin de línea (si falta, se asume que sí: el backend igual responde 403). */
  puede_cargar?: boolean;
  puede_cargar_reclamos?: boolean;
  resumen: { modulos: number; accesorios: number; no_en_app: number; cancelados: number; personas: number };
}

export interface IndicadorControl {
  fecha: string;
  catalogo: Catalogo | null;
  modelo: string | null;
  terminacion: Terminacion | null;
  tipo: string | null;
  pedido_codigo: string;
  en_app: boolean;
  es_accesorio: boolean;
  cantidad: number;
}

export interface ReclamoIndicador {
  fecha: string;
  codigo: string;
  modulos: number;
  pedido_recorte: string | null;
  detalle: { cantidad: number; tipo: TipoModulo; acabado: AcabadoModulo; modelo: string | null }[];
}

export interface IndicadoresDTO {
  desde: string;
  hasta: string;
  controles: IndicadorControl[];
  pedidos_terminados: { fecha: string; pedido_id: string | null; pedido_codigo: string; cliente: string | null; confirmado_en: string }[];
  reclamos: ReclamoIndicador[];
}

export interface PedidoBuscado {
  pedido_codigo: string;
  cliente: string | null;
  pedido_id: string | null;
}

/** Estación visible con una planilla de Calidad (GET /calidad/estaciones?planilla=). */
export interface EstacionCalidad {
  id: string;
  nombre: string;
  puede_cargar?: boolean;
}

/** Registros de Calidad (GET /calidad/registros, diseño.md §23.17): cada marca del período, también las canceladas. */
export interface RegistroCalidad extends ControlDTO {
  fecha: string;
  estacion: { id: string; nombre: string };
}
export interface RegistrosCalidadDTO {
  desde: string;
  hasta: string;
  registros: RegistroCalidad[];
}
