// Tokens de API del MCP — espejo de /tokens-api del backend. El secreto completo solo llega al crear o regenerar.
export type EstadoToken = "ACTIVO" | "VENCIDO" | "REVOCADO";

export interface TokenApi {
  id: string;
  nombre: string;
  /** Primeros caracteres del token (nst_xxxxxxxx), para reconocerlo. */
  prefijo: string;
  usuario: { id: string; nombre_completo: string; rol: string };
  creado_en: string;
  creado_por_nombre: string | null;
  vence_en: string;
  ultimo_uso_en: string | null;
  revocado_en: string | null;
  estado: EstadoToken;
}

export interface UsuarioConToken {
  id: string;
  nombre_completo: string;
  rol: string;
}

/** Respuesta de crear / regenerar: el secreto se muestra una sola vez. */
export interface TokenConSecreto {
  token: TokenApi;
  secreto: string;
}

export const DIAS_POR_DEFECTO = 60;
export const DIAS_MAX = 365;
/** Aviso visual cuando faltan este número de días o menos. */
export const DIAS_AVISO = 7;
