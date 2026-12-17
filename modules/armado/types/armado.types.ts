// Armado: espejo de los DTOs de /api/armado (diseño.md §24.8, contrato cerrado 2026-12-15).
import type { Catalogo, PartidaDTO, Terminacion } from "@/modules/calidad/types/calidad.types";

export type TipoArmado = "ALACENA" | "BAJO" | "COLUMNA" | "ESPECIAL" | "CAJONERA" | "CAJONERA_PLACARD" | "OTRO";
export type TipoRegistro = "NORMAL" | "REPROCESO" | "RECLAMO" | "OTRO";

export interface ArmadoModuloDTO {
  pedido_codigo: string;
  id_escena: number;
  pedido_id: string | null;
  modulo_id: string | null;
  en_app: boolean;
  cliente: string | null;
  descripcion: string;
  catalogo: Catalogo | null;
  modelo: string | null;
  terminacion: Terminacion | null;
  tipo_armado: TipoArmado;
  subtipo: string | null;
  cajones: number | null;
  /** Número que dice la partida (aviso si ≠ cajones). */
  cajones_partida: number | null;
  partida: PartidaDTO | null;
}

export interface PiezaDespieceDTO {
  despiece_tipo_id: string;
  articulo: string;
  descripcion: string | null;
  medida1: number;
  medida2: number;
  unidades: number;
}

export interface RegistroDTO {
  id: string;
  tipo: TipoRegistro;
  pedido_codigo: string | null;
  id_escena: number | null;
  pedido_id: string | null;
  modulo_id: string | null;
  en_app: boolean;
  cliente: string | null;
  descripcion: string | null;
  catalogo: Catalogo | null;
  modelo: string | null;
  terminacion: Terminacion | null;
  tipo_armado: TipoArmado | null;
  subtipo: string | null;
  cajones: number | null;
  codigo_reclamo: string | null;
  pedido_recorte: string | null;
  hora_inicio: string | null;
  hora_fin: string | null;
  observaciones: string | null;
  /** Reproceso. */
  piezas: { despiece_tipo_id: string; cantidad: number; descripcion: string | null; articulo: string; medida1: number; medida2: number }[];
  /** Reclamo. */
  modulos: { cantidad: number; tipo_armado: TipoArmado; id_escena: number | null; descripcion: string | null; cajones: number | null }[];
  creado_en: string;
  creado_por: string;
  cancelado_en: string | null;
  cancelado_por: string | null;
  motivo_cancelacion: string | null;
}

export interface ArmadoAvanceDTO {
  pedido_codigo: string;
  pedido_id: string | null;
  cliente: string | null;
  en_app: boolean;
  /** Solo tipo_armado ≠ OTRO. */
  modulos: { total: number; armados: number };
  cajones: { total: number; armados: number };
  modulos_lista: {
    modulo_id: string;
    id_escena: number;
    descripcion: string;
    tipo_armado: TipoArmado;
    cajones: number | null;
    armado: { registro_id: string; estado: string; color: string | null } | null;
  }[];
}

export interface ArmadoEscaneoDTO {
  resultado: "ARMADO" | "YA_ARMADO";
  registro: RegistroDTO;
  modulo: ArmadoModuloDTO;
  avance: ArmadoAvanceDTO | null;
}

export interface ArmadoOperarioDTO {
  usuario_id: string | null;
  nombre: string;
  bloqueado: boolean;
  tildado: boolean;
}

export interface ArmadoParteDTO {
  id: string | null;
  estacion: { id: string; nombre: string };
  fecha: string;
  observaciones: string | null;
  version: string | null;
  puede_cargar: boolean;
  operarios: ArmadoOperarioDTO[];
  /** Todos los tipos, incluidos cancelados, más recientes primero. */
  registros: RegistroDTO[];
  resumen: { modulos: number; cajones: number; otros_modulos: number; reprocesos: number; piezas_reproceso: number; reclamos: number; modulos_reclamo: number; minutos_otros: number; personas: number };
}

export interface EstacionArmado {
  id: string;
  nombre: string;
  puede_cargar: boolean;
}

export interface ModuloTeowinReclamo {
  id_escena: number;
  descripcion: string;
  capitulo: string | null;
  tipo_armado: TipoArmado;
  cajones: number | null;
}

export interface ArmadoIndicadoresDTO {
  desde: string;
  hasta: string;
  modulos: { fecha: string; pedido_codigo: string; catalogo: Catalogo | null; modelo: string | null; terminacion: Terminacion | null; tipo_armado: TipoArmado; subtipo: string | null; en_app: boolean; cantidad: number; cajones: number }[];
  reprocesos: { fecha: string; pedido_codigo: string; registros: number; piezas: number }[];
  reclamos: { fecha: string; codigo_reclamo: string; modulos: number; cajones: number }[];
  otros: { fecha: string; registros: number; minutos: number }[];
}
