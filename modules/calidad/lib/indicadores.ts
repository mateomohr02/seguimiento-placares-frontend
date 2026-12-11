// Agrupar y filtrar los controles de Calidad para los indicadores (diseño.md §23.7). Lógica pura, sin React.
import type { IndicadorControl, ReclamoIndicador } from "../types/calidad.types";
import { ACABADOS_MODULO, ETIQUETA_ACABADO_MODULO, ETIQUETA_CATALOGO, ETIQUETA_TERMINACION, ETIQUETA_TIPO_MODULO, resumenDetalle, TIPOS_MODULO, type AcabadoModulo, type TipoModulo } from "./formato";

export type Clave = "catalogo" | "modelo" | "terminacion" | "tipo" | "pedido";
export type Granularidad = "dia" | "semana" | "mes" | "total";

export const CLAVES: Clave[] = ["catalogo", "modelo", "terminacion", "tipo", "pedido"];
export const ETIQUETA_CLAVE: Record<Clave, string> = { catalogo: "Catálogo", modelo: "Modelo", terminacion: "Terminación", tipo: "Tipo", pedido: "Pedido" };
export const ETIQUETA_GRANULARIDAD: Record<Granularidad, string> = { dia: "Por día", semana: "Por semana", mes: "Por mes", total: "Todo el período" };

export interface Opciones {
  granularidad: Granularidad;
  /** Claves por las que se agrupa, en el orden elegido (a la izquierda de la tabla). */
  claves: Clave[];
  /** Valores permitidos por clave (con la etiqueta de `valorDe`); sin entrada = sin filtro. */
  filtros?: Partial<Record<Clave, Set<string>>>;
  /** Los accesorios no son módulos: por defecto no cuentan. */
  incluirAccesorios?: boolean;
}

export interface FilaAgrupada {
  /** Etiqueta del período (null con granularidad «total»). */
  periodo: string | null;
  /** Valor de cada clave elegida, en el mismo orden que `claves`. */
  valores: string[];
  cantidad: number;
}

export const SIN_DATO: Record<Clave, string> = { catalogo: "Sin catálogo", modelo: "Sin modelo", terminacion: "Sin terminación", tipo: "Sin tipo", pedido: "Sin pedido" };

/** Valor (ya con etiqueta legible) de una fila para una clave. */
export function valorDe(f: IndicadorControl, clave: Clave): string {
  switch (clave) {
    case "catalogo":
      return f.catalogo ? ETIQUETA_CATALOGO[f.catalogo] : SIN_DATO.catalogo;
    case "modelo":
      return f.modelo ?? SIN_DATO.modelo;
    case "terminacion":
      return f.terminacion ? ETIQUETA_TERMINACION[f.terminacion] : SIN_DATO.terminacion;
    case "tipo":
      return f.tipo ?? SIN_DATO.tipo;
    case "pedido":
      return f.pedido_codigo || SIN_DATO.pedido;
  }
}

const aFecha = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Clave ordenable del período: día = la fecha; semana = el lunes de esa semana; mes = AAAA-MM. */
export function periodoDe(fecha: string, g: Granularidad): string | null {
  if (g === "total") return null;
  if (g === "dia") return fecha;
  if (g === "mes") return fecha.slice(0, 7);
  const d = aFecha(fecha);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // lunes
  return iso(d);
}

const MESES_CORTOS = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];
const mesCorto = (f: string) => MESES_CORTOS[Number(f.slice(5, 7)) - 1];
/** «2026-11-11» → «11 nov.». Se arma a mano (sin `Date` local) para no desfasar el día por zona horaria. */
/** Con `conAnio` agrega el año: «9 dic. 2025» (para períodos que cruzan de año). */
export const formatoDiaCorto = (f: string, conAnio = false) => `${Number(f.slice(8, 10))} ${mesCorto(f)}${conAnio ? ` ${f.slice(0, 4)}` : ""}`;
/** ¿El rango cruza de año? Entonces las fechas llevan año. */
export const cruzaAnio = (desde: string, hasta: string) => desde.slice(0, 4) !== hasta.slice(0, 4);

/** Rango en palabras: «1 al 15 de dic. 2026», «28 nov. al 5 dic. 2026», «11 dic. 2026». */
export function formatoRango(desde: string, hasta: string): string {
  if (desde === hasta) return `${formatoDiaCorto(desde)} ${desde.slice(0, 4)}`;
  if (desde.slice(0, 7) === hasta.slice(0, 7)) return `${Number(desde.slice(8, 10))} al ${Number(hasta.slice(8, 10))} de ${mesCorto(hasta)} ${hasta.slice(0, 4)}`;
  if (desde.slice(0, 4) === hasta.slice(0, 4)) return `${formatoDiaCorto(desde)} al ${formatoDiaCorto(hasta)} ${hasta.slice(0, 4)}`;
  return `${formatoDiaCorto(desde)} ${desde.slice(0, 4)} al ${formatoDiaCorto(hasta)} ${hasta.slice(0, 4)}`;
}

/** Texto del período para mostrar: «9 dic.», «Semana del 7 dic.», «dic. 2026». */
export function etiquetaPeriodo(p: string, g: Granularidad, conAnio = false): string {
  if (g === "mes") return `${mesCorto(`${p}-01`)} ${p.slice(0, 4)}`;
  return g === "semana" ? `Semana del ${formatoDiaCorto(p, conAnio)}` : formatoDiaCorto(p, conAnio);
}

/** Valores distintos de una clave (para armar los filtros), ordenados. */
export const opcionesDe = (filas: IndicadorControl[], clave: Clave) => [...new Set(filas.map((f) => valorDe(f, clave)))].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

/** Pasa los filtros por clave (sin tocar el criterio de accesorios). */
export const pasaFiltros = (f: IndicadorControl, filtros?: Partial<Record<Clave, Set<string>>>) => !CLAVES.some((c) => filtros?.[c] && !filtros[c].has(valorDe(f, c)));

export function agrupar(filas: IndicadorControl[], o: Opciones): { filas: FilaAgrupada[]; total: number } {
  const acumulado = new Map<string, { periodo: string | null; valores: string[]; cantidad: number }>();
  for (const f of filas) {
    if (f.es_accesorio && !o.incluirAccesorios) continue;
    if (!pasaFiltros(f, o.filtros)) continue;
    const periodo = periodoDe(f.fecha, o.granularidad);
    const valores = o.claves.map((c) => valorDe(f, c));
    const k = JSON.stringify([periodo, valores]);
    const prev = acumulado.get(k);
    if (prev) prev.cantidad += f.cantidad;
    else acumulado.set(k, { periodo, valores, cantidad: f.cantidad });
  }
  const orden = [...acumulado.values()].sort((a, b) => {
    if (a.periodo !== b.periodo) return (a.periodo ?? "").localeCompare(b.periodo ?? "");
    for (let i = 0; i < a.valores.length; i++) {
      const c = a.valores[i].localeCompare(b.valores[i], "es", { numeric: true });
      if (c !== 0) return c;
    }
    return 0;
  });
  return {
    filas: orden.map((r) => ({ periodo: r.periodo === null ? null : etiquetaPeriodo(r.periodo, o.granularidad), valores: r.valores, cantidad: r.cantidad })),
    total: orden.reduce((s, r) => s + r.cantidad, 0),
  };
}

// ---------- Panel de indicadores (diseño.md §23.14) ----------

export const ACABADOS = [...ACABADOS_MODULO.map((a) => ETIQUETA_ACABADO_MODULO[a]), "Sin acabado"] as const;
export type Acabado = (typeof ACABADOS)[number];
/** Colores fijos por acabado: no cambian al filtrar. */
export const COLOR_ACABADO: Record<Acabado, string> = {
  Melamina: "#257de0",
  "Melamina con vidrio": "#7fb6f2",
  "Termolaminado 3D": "#f47230",
  "Termolaminado 3D con vidrio": "#9c36b5",
  "Marco de aluminio": "#be2b3a",
  "Marco de aluminio con vidrio": "#00b894",
  "Sin acabado": "#a3a3a3",
};
export const acabadoDe = (f: IndicadorControl): Acabado => (f.terminacion ? ETIQUETA_TERMINACION[f.terminacion] : "Sin acabado");

const DIA_MS = 86_400_000;
const sumarDias = (isoFecha: string, n: number) => iso(new Date(aFecha(isoFecha).getTime() + n * DIA_MS));
const diasEntre = (d: string, h: string) => Math.round((aFecha(h).getTime() - aFecha(d).getTime()) / DIA_MS) + 1;
/** Más de 62 días: una barra por semana. */
export const LIMITE_DIAS_SEMANAL = 62;

export interface Atajo {
  id: string;
  etiqueta: string;
  desde: string;
  hasta: string;
}

/** Atajos de período a partir de la fecha local de hoy. Semana de lunes a domingo; la semana y el mes en curso llegan hasta hoy. */
export function atajosFecha(hoy: string): Atajo[] {
  const lunes = periodoDe(hoy, "semana") as string;
  const lunesPasado = sumarDias(lunes, -7);
  const mes1 = `${hoy.slice(0, 7)}-01`;
  const finMesPasado = sumarDias(mes1, -1);
  return [
    { id: "hoy", etiqueta: "Hoy", desde: hoy, hasta: hoy },
    { id: "ayer", etiqueta: "Ayer", desde: sumarDias(hoy, -1), hasta: sumarDias(hoy, -1) },
    { id: "semana", etiqueta: "Esta semana", desde: lunes, hasta: hoy },
    { id: "semana-pasada", etiqueta: "Semana pasada", desde: lunesPasado, hasta: sumarDias(lunesPasado, 6) },
    { id: "mes", etiqueta: "Este mes", desde: mes1, hasta: hoy },
    { id: "mes-pasado", etiqueta: "Mes pasado", desde: `${finMesPasado.slice(0, 7)}-01`, hasta: finMesPasado },
    { id: "30", etiqueta: "Últimos 30 días", desde: sumarDias(hoy, -29), hasta: hoy },
  ];
}

export interface Barra {
  /** Clave ordenable: el día, o el lunes de la semana. */
  clave: string;
  /** Etiqueta corta del eje: «9 dic.». */
  etiqueta: string;
  /** Texto completo para tooltip y tabla. */
  titulo: string;
  valores: Record<string, number>;
  total: number;
}

/** Barras vacías (valores en cero) de desde a hasta: una por día, o una por semana si el rango supera 62 días. */
function barrasVacias(desde: string, hasta: string, ids: readonly string[]): { barras: Map<string, Barra>; semanal: boolean } {
  const anio = cruzaAnio(desde, hasta);
  const semanal = desde <= hasta && diasEntre(desde, hasta) > LIMITE_DIAS_SEMANAL;
  const barras = new Map<string, Barra>();
  if (desde > hasta) return { barras, semanal };
  for (let c = semanal ? (periodoDe(desde, "semana") as string) : desde; c <= hasta; c = sumarDias(c, semanal ? 7 : 1)) {
    barras.set(c, { clave: c, etiqueta: formatoDiaCorto(c, anio), titulo: etiquetaPeriodo(c, semanal ? "semana" : "dia", anio), valores: Object.fromEntries(ids.map((i) => [i, 0])), total: 0 });
  }
  return { barras, semanal };
}

/** Serie por día (o semana) de desde a hasta, con ceros, a partir de items ya filtrados {fecha, serie, cantidad}. */
export function serieTemporal(items: { fecha: string; serie: string; cantidad: number }[], desde: string, hasta: string, ids: readonly string[]): Barra[] {
  const { barras, semanal } = barrasVacias(desde, hasta, ids);
  for (const it of items) {
    const b = barras.get(semanal ? (periodoDe(it.fecha, "semana") as string) : it.fecha);
    if (!b || !(it.serie in b.valores)) continue;
    b.valores[it.serie] += it.cantidad;
    b.total += it.cantidad;
  }
  return [...barras.values()];
}

/** Módulos controlados por día y acabado (respeta filtros y accesorios). */
export function modulosPorDia(filas: IndicadorControl[], desde: string, hasta: string, o: Pick<Opciones, "filtros" | "incluirAccesorios">): Barra[] {
  const items = filas.filter((f) => (!f.es_accesorio || o.incluirAccesorios) && pasaFiltros(f, o.filtros)).map((f) => ({ fecha: f.fecha, serie: acabadoDe(f), cantidad: f.cantidad }));
  return serieTemporal(items, desde, hasta, ACABADOS);
}

/** Pedidos terminados por día (una sola serie «Pedidos»). */
export const pedidosPorDia = (fechas: string[], desde: string, hasta: string): Barra[] =>
  serieTemporal(fechas.map((fecha) => ({ fecha, serie: "Pedidos", cantidad: 1 })), desde, hasta, ["Pedidos"]);

/** Promedio de módulos por día con actividad (días sin actividad no cuentan); 0 si no hay ninguno. */
export function promedioPorDiaActivo(barras: { total: number }[]): number {
  const activos = barras.filter((b) => b.total > 0);
  return activos.length ? activos.reduce((s, b) => s + b.total, 0) / activos.length : 0;
}

// ---------- Rediseño v2: períodos, días trabajados, horas productivas ----------

/** Jornada: lunes a viernes de 6:00 a 16:00, con descanso de 11:30 a 12:10 (en minutos desde las 0:00). */
export const JORNADA_INICIO_MIN = 6 * 60;
export const JORNADA_FIN_MIN = 16 * 60;
export const DESCANSO_INICIO_MIN = 11 * 60 + 30;
export const DESCANSO_FIN_MIN = 12 * 60 + 10;
/** Horas productivas por día trabajado: 9 h 20 min = 9,333… h. */
export const HORAS_POR_DIA = (JORNADA_FIN_MIN - JORNADA_INICIO_MIN - (DESCANSO_FIN_MIN - DESCANSO_INICIO_MIN)) / 60;

/** «9 h 20 min» a partir de horas decimales. */
export function formatoHoras(h: number): string {
  const min = Math.round(h * 60);
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
}

/** Período anterior de igual duración, justo antes de `desde` (1–15 dic → 16–30 nov). */
export function periodoAnterior(desde: string, hasta: string): { desde: string; hasta: string } {
  const n = diasEntre(desde, hasta);
  const fin = sumarDias(desde, -1);
  return { desde: sumarDias(fin, -(n - 1)), hasta: fin };
}

/** Días con producción: fechas distintas con al menos un módulo controlado (hay que pasar las filas ya filtradas). */
export const diasTrabajados = (filas: IndicadorControl[]): number => new Set(filas.filter((f) => f.cantidad > 0).map((f) => f.fecha)).size;

/** Variación porcentual (actual contra anterior); null si el anterior es 0 (no se puede calcular). */
export const variacion = (actual: number, anterior: number): number | null => (anterior === 0 ? null : ((actual - anterior) / anterior) * 100);

/** Filas que cuentan como módulos con los filtros del panel. */
export const filasModulos = (filas: IndicadorControl[], o: Pick<Opciones, "filtros" | "incluirAccesorios">) => filas.filter((f) => (!f.es_accesorio || o.incluirAccesorios) && pasaFiltros(f, o.filtros));

/** Quita las barras sin actividad (días sin producción). */
export const soloActivas = (barras: Barra[]) => barras.filter((b) => b.total > 0);

export interface SerieSegmento {
  id: string;
  nombre: string;
  color: string;
}
/** Colores fijos para los modelos principales (por orden de cantidad); validados con la herramienta de paletas y distintos de los de acabado. «Otros» siempre gris. */
export const PALETA_MODELO = ["#8e5bd6", "#c79100", "#d6336c", "#0f9bb0", "#6b8e23"];
export const COLOR_OTROS = "#a3a3a3";
export const MAX_MODELOS = PALETA_MODELO.length;

/** Series por modelo: ranking y colores sobre TODOS los controles no accesorios del período, sin filtros (un filtro no repinta a nadie). Los principales y «Otros» si sobran. */
export function seriesModelo(filas: IndicadorControl[]): SerieSegmento[] {
  const cant = new Map<string, number>();
  for (const f of filas) if (!f.es_accesorio) cant.set(valorDe(f, "modelo"), (cant.get(valorDe(f, "modelo")) ?? 0) + f.cantidad);
  return topConOtros([...cant].map(([nombre, cantidad]) => ({ nombre, cantidad })), MAX_MODELOS).map((x, i) => ({ id: x.nombre, nombre: x.nombre, color: x.nombre === "Otros" ? COLOR_OTROS : PALETA_MODELO[i] }));
}

export const SERIES_ACABADO: SerieSegmento[] = ACABADOS.map((a) => ({ id: a, nombre: a, color: COLOR_ACABADO[a] }));

/** Módulos por día (o semana) segmentados por modelo o por acabado. Con modelo, los que no entran entre los principales (del período entero, sin filtros) van a «Otros». */
export function modulosSegmentados(filas: IndicadorControl[], desde: string, hasta: string, o: Pick<Opciones, "filtros" | "incluirAccesorios">, por: "modelo" | "acabado"): { barras: Barra[]; series: SerieSegmento[] } {
  const f = filasModulos(filas, o);
  const series = por === "acabado" ? SERIES_ACABADO : seriesModelo(filas);
  const ids = new Set(series.map((s) => s.id));
  const serieDe = (x: IndicadorControl) => (por === "acabado" ? acabadoDe(x) : ids.has(valorDe(x, "modelo")) ? valorDe(x, "modelo") : "Otros");
  const barras = serieTemporal(f.map((x) => ({ fecha: x.fecha, serie: serieDe(x), cantidad: x.cantidad })), desde, hasta, series.map((s) => s.id));
  // Con filtros, la leyenda deja afuera las series sin módulos; los colores no cambian.
  return { barras, series: por === "acabado" ? series : series.filter((s) => barras.some((b) => b.valores[s.id] > 0)) };
}

/** Los n con más cantidad y el resto sumado en «Otros» (si hay más de n). */
export function topConOtros<T extends { nombre: string; cantidad: number }>(items: T[], n: number): { nombre: string; cantidad: number }[] {
  const orden = [...items].sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"));
  if (orden.length <= n) return orden;
  return [...orden.slice(0, n), { nombre: "Otros", cantidad: orden.slice(n).reduce((s, x) => s + x.cantidad, 0) }];
}

// ---------- Reclamos: detalle de módulos ----------

export const SIN_DETALLE = "Sin detalle";
export const SIN_MODELO = "Sin modelo";
export const OTROS = "Otros";
export const SERIE_RECLAMADOS = "Módulos reclamados";
export const ORIGEN_RECORTE = "Con pedido de recorte";
export const ORIGEN_SOLO_HT = "Solo HT";
/** Grises (sin dato): «Sin detalle» es el de siempre; «Sin modelo» y «Otros» se distinguen entre sí en el gráfico por modelo. */
export const COLOR_SIN_DETALLE = "#c4c4c4";
export const COLOR_SIN_MODELO = "#6b6b6b";
/** Colores fijos por tipo y por acabado de módulo reclamado (validados con la herramienta de paletas). Los mismos colores que el gráfico de módulos controlados. */
export const COLOR_TIPO_RECLAMO: Record<TipoModulo, string> = { ALACENA: "#8e5bd6", BAJO: "#c79100", COLUMNA: "#d6336c", PLACA: "#0f9bb0", PLACARD: "#6b8e23", OTRO: "#3b5bdb" };
export const COLOR_ACABADO_RECLAMO = Object.fromEntries(ACABADOS_MODULO.map((a) => [a, COLOR_ACABADO[ETIQUETA_ACABADO_MODULO[a]]])) as Record<AcabadoModulo, string>;
export const COLOR_ORIGEN: Record<string, string> = { [ORIGEN_RECORTE]: "#a61e4d", [ORIGEN_SOLO_HT]: "#099268" };
const COLOR_EXTRA: Record<string, string> = { [SIN_DETALLE]: COLOR_SIN_DETALLE, [SIN_MODELO]: COLOR_SIN_MODELO, [OTROS]: COLOR_OTROS };

export type SegReclamo = "total" | "tipo" | "acabado" | "modelo" | "origen";

export const modulosReclamados = (reclamos: ReclamoIndicador[]) => reclamos.reduce((s, r) => s + r.modulos, 0);
export const reclamosConRecorte = (reclamos: ReclamoIndicador[]) => reclamos.filter((r) => r.pedido_recorte).length;
/** Módulos reclamados cada 100 módulos controlados; null si no se controló ninguno. */
export const tasaReclamo = (reclamados: number, controlados: number): number | null => (controlados > 0 ? (reclamados / controlados) * 100 : null);

/** Módulos reclamados por día (o semana), en total o partidos por tipo, acabado, modelo u origen. Los reclamos viejos, sin detalle, van a «Sin detalle». */
/** Con `por = "modelo"`, los colores y los modelos principales son los mismos que en `seriesModelo(controles)` (controles del período sin filtros); los demás van a «Otros». */
export function reclamosSegmentados(reclamos: ReclamoIndicador[], controles: IndicadorControl[], desde: string, hasta: string, por: SegReclamo): { barras: Barra[]; series: SerieSegmento[] } {
  const seriesMod = por === "modelo" ? seriesModelo(controles).filter((x) => x.id !== OTROS) : [];
  const principales = seriesMod.map((x) => x.id);
  let series: SerieSegmento[];
  if (por === "total") series = [{ id: SERIE_RECLAMADOS, nombre: SERIE_RECLAMADOS, color: "var(--chart-1)" }];
  else if (por === "tipo") series = TIPOS_MODULO.map((t) => ({ id: ETIQUETA_TIPO_MODULO[t], nombre: ETIQUETA_TIPO_MODULO[t], color: COLOR_TIPO_RECLAMO[t] }));
  else if (por === "acabado") series = ACABADOS_MODULO.map((a) => ({ id: ETIQUETA_ACABADO_MODULO[a], nombre: ETIQUETA_ACABADO_MODULO[a], color: COLOR_ACABADO_RECLAMO[a] }));
  else if (por === "origen") series = [ORIGEN_RECORTE, ORIGEN_SOLO_HT].map((id) => ({ id, nombre: id, color: COLOR_ORIGEN[id] }));
  else series = seriesMod.filter((x) => reclamos.some((r) => r.detalle.some((d) => d.modelo?.trim() === x.id)));
  const modelo = (m: string | null) => (m?.trim() ? (principales.includes(m.trim()) ? m.trim() : OTROS) : SIN_MODELO);
  const items = reclamos.flatMap((r) => {
    if (por === "total") return [{ fecha: r.fecha, serie: SERIE_RECLAMADOS, cantidad: r.modulos }];
    if (por === "origen") return [{ fecha: r.fecha, serie: r.pedido_recorte ? ORIGEN_RECORTE : ORIGEN_SOLO_HT, cantidad: r.modulos }];
    if (!r.detalle.length) return [{ fecha: r.fecha, serie: SIN_DETALLE, cantidad: r.modulos }];
    return r.detalle.map((d) => ({ fecha: r.fecha, serie: por === "tipo" ? ETIQUETA_TIPO_MODULO[d.tipo] : por === "acabado" ? ETIQUETA_ACABADO_MODULO[d.acabado] : modelo(d.modelo), cantidad: d.cantidad }));
  });
  // Series grises (sin detalle, sin modelo, otros): solo si hay datos; los colores no dependen del ranking de las demás.
  for (const extra of [OTROS, SIN_MODELO, SIN_DETALLE]) if (items.some((i) => i.serie === extra)) series.push({ id: extra, nombre: extra, color: COLOR_EXTRA[extra] });
  return { barras: serieTemporal(items, desde, hasta, series.map((s) => s.id)), series };
}

/** Máximo «lindo» del eje vertical y sus marcas (de 0 a max, hasta 4 tramos). */
export function escalaEje(max: number): { max: number; marcas: number[] } {
  const m = Math.max(1, max);
  for (let pot = 1; pot <= 1e9; pot *= 10) {
    for (const base of [1, 2, 5]) {
      const paso = base * pot;
      if (paso * 4 >= m) {
        const tope = Math.ceil(m / paso) * paso;
        return { max: tope, marcas: Array.from({ length: tope / paso + 1 }, (_, i) => i * paso) };
      }
    }
  }
  return { max: m, marcas: [0, m] };
}

// Autoverificación mínima (no hay corredor de tests en el frontend): se puede correr con `node --experimental-strip-types`.
export function _autoprueba(): void {
  const base = { catalogo: "COCINAS", modelo: "URBAN", terminacion: "MELAMINA", tipo: "MÓDULOS BAJOS", pedido_codigo: "P1", en_app: true, es_accesorio: false, cantidad: 1 } as const;
  const filas: IndicadorControl[] = [
    { ...base, fecha: "2026-12-07" },
    { ...base, fecha: "2026-12-09", cantidad: 2 },
    { ...base, fecha: "2026-12-14", modelo: "PURA" },
    { ...base, fecha: "2026-12-09", es_accesorio: true },
  ];
  const sem = agrupar(filas, { granularidad: "semana", claves: ["modelo"] });
  const ok = (c: boolean, m: string) => {
    if (!c) throw new Error(`autoprueba: ${m}`);
  };
  ok(sem.total === 4 && sem.filas.length === 2, "semana agrupa lunes 07 y 09 juntos, sin accesorios");
  ok(sem.filas[0].periodo === "Semana del 7 dic." && sem.filas[0].cantidad === 3, "primera semana suma 3");
  ok(agrupar(filas, { granularidad: "total", claves: [], filtros: { modelo: new Set(["PURA"]) } }).total === 1, "filtro por modelo");
  ok(agrupar(filas, { granularidad: "mes", claves: [], incluirAccesorios: true }).total === 5, "incluye accesorios");

  // Serie por día con ceros y por acabado.
  const dias = modulosPorDia(filas, "2026-12-07", "2026-12-10", {});
  ok(dias.length === 4 && dias[1].total === 0 && dias[2].valores.Melamina === 2 && dias[0].titulo === "7 dic.", "serie diaria con ceros");
  ok(modulosPorDia(filas, "2026-12-07", "2026-12-10", { incluirAccesorios: true })[2].total === 3, "serie incluye accesorios");
  ok(modulosPorDia(filas, "2026-12-07", "2026-12-10", { filtros: { modelo: new Set(["PURA"]) } }).every((b) => b.total === 0), "serie respeta filtros");
  ok(modulosPorDia([{ ...base, fecha: "2026-12-09", terminacion: null }], "2026-12-09", "2026-12-09", {})[0].valores["Sin acabado"] === 1, "sin acabado");
  // Rango largo: por semana (lunes), 63 días.
  const sem63 = modulosPorDia(filas, "2026-10-08", "2026-12-09", {});
  ok(sem63.length === 10 && sem63[0].clave === "2026-10-05" && sem63[9].clave === "2026-12-07" && sem63[9].total === 3, "semanal si > 62 días");
  ok(modulosPorDia(filas, "2026-10-09", "2026-12-09", {}).length === 62, "exactamente 62 días sigue diario");
  ok(modulosPorDia(filas, "2026-12-10", "2026-12-07", {}).length === 0, "rango invertido vacío");
  ok(pedidosPorDia(["2026-12-09", "2026-12-09", "2026-12-08"], "2026-12-08", "2026-12-09").map((b) => b.total).join() === "1,2", "pedidos por día");
  ok(promedioPorDiaActivo(dias) === 1.5, "promedio por día con actividad (1 y 2 módulos = 1,5)");
  ok(promedioPorDiaActivo([]) === 0, "promedio sin datos");
  // Top 8 + Otros.
  const muchos = Array.from({ length: 10 }, (_, i) => ({ nombre: `M${i}`, cantidad: 10 - i }));
  const top = topConOtros(muchos, 8);
  ok(top.length === 9 && top[8].nombre === "Otros" && top[8].cantidad === 3, "top 8 + Otros");
  ok(topConOtros(muchos.slice(0, 8), 8).length === 8, "sin Otros si entran");
  // Atajos (2026-12-09 es miércoles).
  const a = Object.fromEntries(atajosFecha("2026-12-09").map((x) => [x.id, x]));
  ok(a.semana.desde === "2026-12-07" && a.semana.hasta === "2026-12-09", "esta semana");
  ok(a["semana-pasada"].desde === "2026-11-30" && a["semana-pasada"].hasta === "2026-12-06", "semana pasada");
  ok(a.ayer.desde === "2026-12-08" && a.mes.desde === "2026-12-01", "ayer y mes");
  ok(a["mes-pasado"].desde === "2026-11-01" && a["mes-pasado"].hasta === "2026-11-30" && a["30"].desde === "2026-11-10", "mes pasado y 30 días");
  ok(atajosFecha("2027-01-03").find((x) => x.id === "mes-pasado")?.desde === "2026-12-01", "mes pasado cruza el año");

  // Rediseño v2: fechas, períodos, días trabajados, horas, variación, segmentación por modelo.
  ok(formatoDiaCorto("2026-11-11") === "11 nov." && formatoDiaCorto("2026-12-01") === "1 dic.", "formato día corto");
  ok(formatoRango("2026-12-01", "2026-12-15") === "1 al 15 de dic. 2026" && formatoRango("2026-11-28", "2026-12-05") === "28 nov. al 5 dic. 2026", "rango en palabras");
  ok(formatoRango("2026-12-28", "2027-01-03") === "28 dic. 2026 al 3 ene. 2027" && formatoRango("2026-12-11", "2026-12-11") === "11 dic. 2026", "rango entre años y de un día");
  const pa = periodoAnterior("2026-12-01", "2026-12-15");
  // Año en las etiquetas solo si el rango cruza de año.
  const cruz = modulosSegmentados([{ ...base, fecha: "2026-12-30" }, { ...base, fecha: "2027-01-02" }], "2026-12-30", "2027-01-02", {}, "acabado").barras;
  ok(cruz[0].etiqueta === "30 dic. 2026" && cruz[3].titulo === "2 ene. 2027" && formatoDiaCorto("2025-12-09", true) === "9 dic. 2025" && cruzaAnio("2026-12-30", "2027-01-02") && !cruzaAnio("2026-01-01", "2026-12-31"), "año cuando cruza de año");
  ok(dias[0].etiqueta === "7 dic.", "sin año dentro del mismo año");
  ok(pa.desde === "2026-11-16" && pa.hasta === "2026-11-30", "período anterior 1–15 dic = 16–30 nov");
  ok(periodoAnterior("2027-01-01", "2027-01-01").desde === "2026-12-31", "anterior de un día cruza el año");
  ok(periodoAnterior("2026-03-01", "2026-03-31").desde === "2026-01-29", "anterior de un mes largo");
  ok(diasTrabajados(filas.filter((f) => !f.es_accesorio)) === 3 && diasTrabajados([]) === 0 && diasTrabajados([{ ...base, fecha: "2026-12-07" }, { ...base, fecha: "2026-12-07" }]) === 1, "días trabajados");
  ok(Math.abs(HORAS_POR_DIA - 28 / 3) < 1e-9 && formatoHoras(HORAS_POR_DIA) === "9 h 20 min", "9 h 20 min por día");
  ok(variacion(120, 100) === 20 && variacion(50, 100) === -50 && variacion(5, 0) === null && variacion(0, 0) === null, "variación");
  ok(soloActivas(dias).length === 2, "sin días vacíos");
  const mods = [{ ...base, fecha: "2026-12-07", cantidad: 20 }, { ...base, fecha: "2026-12-07", modelo: "CIRO", cantidad: 20 }, { ...base, fecha: "2026-12-07", modelo: "LONDON", cantidad: 10 }];
  const seg = modulosSegmentados(mods, "2026-12-07", "2026-12-07", {}, "modelo");
  ok(seg.barras[0].total === 50 && seg.barras[0].valores.URBAN === 20 && seg.barras[0].valores.CIRO === 20 && seg.barras[0].valores.LONDON === 10 && seg.series.length === 3, "50 = 20 + 20 + 10 por modelo");
  // Un filtro no repinta: el color de URBAN es el mismo con y sin filtro por modelo.
  const conFiltro = modulosSegmentados(mods, "2026-12-07", "2026-12-07", { filtros: { modelo: new Set(["LONDON"]) } }, "modelo");
  ok(conFiltro.series.length === 1 && conFiltro.series[0].color === seg.series.find((x) => x.id === "LONDON")?.color, "el filtro no cambia el color del modelo");
  ok(!PALETA_MODELO.some((c) => Object.values(COLOR_ACABADO).includes(c)), "paleta de modelos distinta a la de acabados");
  const muchosM = Array.from({ length: 10 }, (_, i) => ({ ...base, fecha: "2026-12-07", modelo: `M${i}`, cantidad: 10 - i }));
  const seg2 = modulosSegmentados(muchosM, "2026-12-07", "2026-12-07", {}, "modelo");
  ok(seg2.series.length === 6 && seg2.series[5].nombre === "Otros" && seg2.barras[0].valores.Otros === 15 && seg2.barras[0].total === 55, "modelos: 5 + Otros");
  ok(modulosSegmentados(mods, "2026-12-07", "2026-12-07", {}, "acabado").barras[0].valores.Melamina === 50, "segmenta por acabado");
  // Eje.
  ok(escalaEje(0).max === 1 && escalaEje(7).max === 8 && escalaEje(23).max === 30 && escalaEje(100).max === 100 && escalaEje(101).max === 150, "escala del eje");

  // Reclamos con detalle.
  const rec = (fecha: string, modulos: number, pedido_recorte: string | null, detalle: ReclamoIndicador["detalle"]): ReclamoIndicador => ({ fecha, codigo: "HT-1", modulos, pedido_recorte, detalle });
  const reclamos = [
    rec("2026-12-07", 3, "26-03204", [{ cantidad: 2, tipo: "ALACENA", acabado: "MELAMINA", modelo: "URBAN" }, { cantidad: 1, tipo: "BAJO", acabado: "PVC", modelo: null }]),
    rec("2026-12-07", 4, null, []),
    rec("2026-12-09", 1, null, [{ cantidad: 1, tipo: "BAJO", acabado: "ALUMINIO", modelo: "CIRO" }]),
  ];
  const ctl: IndicadorControl[] = [{ ...base, fecha: "2026-12-07", modelo: "CIRO", cantidad: 20 }, { ...base, fecha: "2026-12-07", modelo: "URBAN", cantidad: 10 }];
  const rt = reclamosSegmentados(reclamos, ctl, "2026-12-07", "2026-12-09", "total");
  ok(rt.barras.map((b) => b.total).join() === "7,0,1" && rt.series.length === 1, "reclamos por día con ceros");
  const rtipo = reclamosSegmentados(reclamos, ctl, "2026-12-07", "2026-12-09", "tipo");
  ok(rtipo.barras[0].valores.Alacena === 2 && rtipo.barras[0].valores.Bajo === 1 && rtipo.barras[0].valores[SIN_DETALLE] === 4 && rtipo.barras[0].total === 7 && rtipo.series.length === 7, "por tipo: viejos en «Sin detalle»");
  ok(rtipo.series[0].color === COLOR_TIPO_RECLAMO.ALACENA && rtipo.series[6].color === COLOR_SIN_DETALLE, "color fijo por tipo");
  const rac = reclamosSegmentados(reclamos, ctl, "2026-12-07", "2026-12-09", "acabado");
  ok(rac.barras[2].valores["Marco de aluminio"] === 1 && rac.barras[0].valores["Termolaminado 3D"] === 1 && rac.series[2].color === COLOR_ACABADO["Termolaminado 3D"], "por acabado (mismos colores que en los controles)");
  ok(acabadoDe({ terminacion: "VIDRIO" } as IndicadorControl) === "Marco de aluminio con vidrio" && acabadoDe({ terminacion: "PVC_VIDRIO" } as IndicadorControl) === "Termolaminado 3D con vidrio", "acabado de controles: valor viejo VIDRIO y con vidrio");
  const rmo = reclamosSegmentados(reclamos, ctl, "2026-12-07", "2026-12-09", "modelo");
  ok(rmo.barras[0].valores.URBAN === 2 && rmo.barras[0].valores[SIN_MODELO] === 1 && rmo.barras[0].valores[SIN_DETALLE] === 4 && rmo.series.map((x) => x.id).join() === "CIRO,URBAN,Sin modelo,Sin detalle", "por modelo: sin modelo y sin detalle aparte");
  const sm = seriesModelo(ctl);
  ok(rmo.series.find((x) => x.id === "URBAN")?.color === sm.find((x) => x.id === "URBAN")?.color && rmo.series[1].color !== PALETA_MODELO[0], "reclamos: mismo color de modelo que el gráfico de módulos (ranking de los controles, no de los reclamos)");
  const rm10 = reclamosSegmentados(Array.from({ length: 7 }, (_, i) => rec("2026-12-07", 1, null, [{ cantidad: 10 - i, tipo: "BAJO", acabado: "MELAMINA_VIDRIO", modelo: `M${i}` }])), Array.from({ length: 7 }, (_, i) => ({ ...base, fecha: "2026-12-07", modelo: `M${i}`, cantidad: 10 - i })), "2026-12-07", "2026-12-07", "modelo");
  ok(rm10.series.length === 6 && rm10.series[5].id === OTROS && rm10.series[5].color === COLOR_OTROS && rm10.barras[0].valores.Otros === 9 && rm10.barras[0].total === 49, "modelos: 5 principales + Otros");
  const ror = reclamosSegmentados(reclamos, ctl, "2026-12-07", "2026-12-09", "origen");
  ok(ror.barras[0].valores[ORIGEN_RECORTE] === 3 && ror.barras[0].valores[ORIGEN_SOLO_HT] === 4 && ror.barras[2].valores[ORIGEN_SOLO_HT] === 1, "origen: con recorte contra solo HT");
  ok(modulosReclamados(reclamos) === 8 && reclamosConRecorte(reclamos) === 1, "totales de reclamos");
  ok(tasaReclamo(5, 200) === 2.5 && tasaReclamo(0, 100) === 0 && tasaReclamo(3, 0) === null, "tasa cada 100 módulos controlados");
  ok(!Object.values(COLOR_ACABADO_RECLAMO).some((c) => Object.values(COLOR_TIPO_RECLAMO).includes(c)), "colores de tipo distintos a los de acabado");
  ok(!Object.values(COLOR_ORIGEN).some((c) => [...Object.values(COLOR_TIPO_RECLAMO), ...Object.values(COLOR_ACABADO_RECLAMO), ...PALETA_MODELO].includes(c)), "colores de origen distintos a los de tipo, acabado y modelo");
  ok(resumenDetalle([{ cantidad: 2, tipo: "ALACENA", acabado: "MELAMINA" }, { cantidad: 1, tipo: "BAJO", acabado: "PVC" }, { cantidad: 3, tipo: "ALACENA", acabado: "MELAMINA" }]) === "5 Alacena Melamina · 1 Bajo Termolaminado 3D" && resumenDetalle([]) === "Sin detalle", "resumen del detalle");
}
