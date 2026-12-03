// Planillas de producción de Termolaminado — diseño.md §14 (espejo de la salida del backend).
export type Estacion = "LIJADO" | "ENCOLADO" | "PVC";
export type EstadoPlanilla = "BORRADOR" | "GUARDADA";

export interface FotoFila {
  id: string;
  mime: string;
  tamano: number;
  creado_en: string;
}

export type MesaTamano = "CHICA" | "GRANDE";

/** Tipo de un registro (fila de Lijado/Encolado o tanda de PVC). ANTERIOR = registros previos al cambio: no se puede elegir en uno nuevo. */
export type TipoRegistro = "PEDIDO" | "REPROCESO" | "RECLAMO" | "MUESTRAS" | "CANTOS" | "ANTERIOR";

/** Pedido con piezas a termolaminar y lo que queda por cargar en una planilla (Lijado, Encolado o PVC). */
export interface PedidoTermolaminado {
  codigo_pedido: string;
  referencia: string | null;
  total: number;
  cargado: number;
  restante: number;
}

/** Pedido cargado en la app (para Reproceso); `total_termolaminado` es null si no tiene piezas a termolaminar. */
export interface PedidoVigente {
  codigo_pedido: string;
  referencia: string | null;
  total_termolaminado: number | null;
}

/** Pedido de una tanda de PVC con las piezas de ese pedido que entraron en la tanda. */
export interface PedidoFila {
  id: string;
  orden: number;
  pedido_codigo: string;
  pedido_id: string | null;
  cantidad_piezas: number;
}

/** Fila de la planilla. En PVC es una TANDA DE MESAS (`mesa_*` + `pedidos`; `cantidad_piezas` = suma de sus pedidos, `pedido_codigo` = ""). */
export interface FilaPlanilla {
  id: string;
  orden: number;
  /** Las respuestas del servidor siempre lo traen; las versiones viejas del historial pueden no tenerlo. */
  tipo: TipoRegistro;
  hora_inicio: string | null;
  hora_fin: string | null;
  pedido_codigo: string;
  pedido_id: string | null;
  cantidad_piezas: number | null;
  observaciones: string | null;
  colocacion_pvc: string | null;
  perfilado: string | null;
  colores: string | null;
  mesa_tamano: MesaTamano | null;
  mesa_cantidad: number | null;
  pedidos: PedidoFila[];
  fotos: FotoFila[];
}

export interface VersionPlanilla {
  id: string;
  version: number;
  guardada_por: string;
  guardada_en: string;
  reemplazada_por: string;
  reemplazada_en: string;
}

/** Estación de trabajo (termolaminado1, mecanizado1…) a la que pertenece una planilla. */
export interface EstacionTrabajoRef {
  id: string;
  nombre: string;
}

/** Operario elegido en una planilla. `usuario_id` es null en las planillas viejas (solo el nombre, como historia). */
export interface OperarioPlanilla {
  usuario_id: string | null;
  nombre: string;
  /** Ya figura en la planilla y no se puede quitar (salvo que `puede_cambiar_bloqueados`). */
  bloqueado: boolean;
}

export interface OperarioDisponible {
  usuario_id: string;
  nombre: string;
}

export interface Planilla {
  /** Una planilla que todavía no se guardó llega «virtual»: sin id (o id vacío). */
  id: string | null;
  estacion: Estacion;
  estacion_trabajo: EstacionTrabajoRef;
  fecha: string;
  estado: EstadoPlanilla;
  operarios: OperarioPlanilla[];
  /** Personas activas de la estación + las ya incluidas en la planilla. */
  operarios_disponibles: OperarioDisponible[];
  /** true para quien tiene `planillas.configurar`: puede cambiar también los operarios bloqueados. */
  puede_cambiar_bloqueados: boolean;
  creado_por: string;
  modificado_por: string;
  creado_en: string;
  actualizado_en: string;
  guardada_en: string | null;
  filas: FilaPlanilla[];
  versiones: VersionPlanilla[];
}

/** Las versiones guardadas antes de PVC por mesa pueden no traer `pedidos`, `mesa_tamano` ni `mesa_cantidad` (o traer `mesa_chica`/`mesa_grande`). */
export type FilaVersion = Omit<FilaPlanilla, "fotos" | "pedidos" | "mesa_tamano" | "mesa_cantidad" | "tipo"> &
  Partial<Pick<FilaPlanilla, "pedidos" | "mesa_tamano" | "mesa_cantidad" | "tipo">> & { mesa_chica?: number | null; mesa_grande?: number | null; fotos: number; fotos_lista?: FotoFila[] };

export interface DatosVersion extends VersionPlanilla {
  planilla_id: string;
  datos: { estado: EstadoPlanilla; operarios: (string | { nombre: string })[]; filas: FilaVersion[] };
}

export interface RegistroPlanilla {
  /** En PVC: id del pedido dentro de la tanda (una fila de registro por tanda y pedido). */
  id: string;
  /** La tanda (fila de la planilla); en Lijado/Encolado es igual a `id`. */
  fila_id: string;
  planilla_id: string;
  estacion: Estacion;
  estacion_trabajo: EstacionTrabajoRef;
  fecha: string;
  estado: EstadoPlanilla;
  operarios: string[];
  orden: number;
  tipo?: TipoRegistro;
  hora_inicio: string | null;
  hora_fin: string | null;
  pedido_codigo: string;
  pedido_id: string | null;
  cantidad_piezas: number | null;
  observaciones: string | null;
  colocacion_pvc: string | null;
  perfilado: string | null;
  colores: string | null;
  mesa_tamano: MesaTamano | null;
  mesa_cantidad: number | null;
  /** Total de piezas de la tanda (PVC); `cantidad_piezas` es solo el de este pedido. */
  piezas_tanda: number | null;
  fotos: number;
  versiones: number;
}

export interface ResumenEstacion {
  registros: number;
  piezas: number;
  minutos: number;
  primera: string | null;
  ultima: string | null;
  /** Piezas cargadas como «Pedido» en esa planilla (borradores incluidos). */
  cargado: number;
  /** Total del pedido menos lo cargado; null si el pedido no tiene total. */
  faltan: number | null;
}

export interface ResumenPedido {
  pedido: string;
  /** null: el pedido no está cargado en la app o no tiene piezas a termolaminar. */
  total: number | null;
  estaciones: Record<Estacion, ResumenEstacion>;
  completo: boolean;
  siguiente: Estacion | null;
}

export interface Indicadores {
  desde: string;
  hasta: string;
  porEstacion: {
    estacion: Estacion;
    dias: number;
    registros: number;
    pedidos: number;
    piezas: number;
    minutos: number;
    piezasPorHora: number | null;
    /** Solo PVC. */
    mesas_chicas?: number | null;
    mesas_grandes?: number | null;
    mesas_por_hora?: number | null;
    porTipo: Record<TipoRegistro, { registros: number; piezas: number }>;
    /** Registros que no entran en minutos ni en «por hora» por no tener hora de inicio y fin. */
    registros_sin_hora: number;
  }[];
  mesasPorDia: { fecha: string; chicas: number; grandes: number }[];
  porDia: { fecha: string; piezas: Record<Estacion, number> }[];
  pedidos: { total: number; completos: number; enProceso: number; sinTotal: number; detalle: ResumenPedido[] };
}

export interface RegistroTraza {
  tipo?: TipoRegistro;
  pedido_codigo: string;
  estacion: Estacion;
  estacion_trabajo: EstacionTrabajoRef;
  fecha: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  cantidad_piezas: number | null;
  /** Solo PVC: tamaño y cantidad de mesas de la tanda (las horas y fotos son de la tanda completa). */
  mesa_tamano?: MesaTamano | null;
  mesa_cantidad?: number | null;
  fotos: number;
  estado: EstadoPlanilla;
  observaciones: string | null;
  planilla_id: string;
}

export interface Trazabilidad extends Omit<ResumenPedido, "estaciones"> {
  /** Solo las estaciones que el usuario puede ver. */
  estaciones: Partial<ResumenPedido["estaciones"]>;
  pedido_id: string | null;
  referencia: string | null;
  registros: RegistroTraza[];
}

/** Estado de producción del catálogo (con cuántas estaciones lo tienen y cuántas marcas hizo). */
export interface EstadoProduccion {
  id: string;
  nombre: string;
  /** #rrggbb con el que se ve el estado en la planificación. */
  color: string | null;
  estaciones: number;
  marcas: number;
}
