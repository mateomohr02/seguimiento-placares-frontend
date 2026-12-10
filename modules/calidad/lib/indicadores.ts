// Agrupar y filtrar los controles de Calidad para los indicadores (diseño.md §23.7). Lógica pura, sin React.
import type { IndicadorControl } from "../types/calidad.types";
import { ETIQUETA_CATALOGO, ETIQUETA_TERMINACION } from "./formato";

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

/** Texto del período para mostrar: «09/12/2026», «Semana del 07/12/2026», «12/2026». */
export function etiquetaPeriodo(p: string, g: Granularidad): string {
  if (g === "mes") return `${p.slice(5, 7)}/${p.slice(0, 4)}`;
  const [y, m, d] = p.split("-");
  const f = `${d}/${m}/${y}`;
  return g === "semana" ? `Semana del ${f}` : f;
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

export const ACABADOS = ["Melamina", "PVC", "Vidrio", "Sin acabado"] as const;
export type Acabado = (typeof ACABADOS)[number];
/** Colores fijos por acabado: no cambian al filtrar. */
export const COLOR_ACABADO: Record<Acabado, string> = { Melamina: "#257de0", PVC: "#f47230", Vidrio: "#00b894", "Sin acabado": "#a3a3a3" };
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
  /** Etiqueta corta del eje: «09/12». */
  etiqueta: string;
  /** Texto completo para tooltip y tabla. */
  titulo: string;
  valores: Record<string, number>;
  total: number;
}

/** Barras vacías (valores en cero) de desde a hasta: una por día, o una por semana si el rango supera 62 días. */
function barrasVacias(desde: string, hasta: string, ids: readonly string[]): { barras: Map<string, Barra>; semanal: boolean } {
  const semanal = desde <= hasta && diasEntre(desde, hasta) > LIMITE_DIAS_SEMANAL;
  const barras = new Map<string, Barra>();
  const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
  if (desde > hasta) return { barras, semanal };
  for (let c = semanal ? (periodoDe(desde, "semana") as string) : desde; c <= hasta; c = sumarDias(c, semanal ? 7 : 1)) {
    barras.set(c, { clave: c, etiqueta: corta(c), titulo: etiquetaPeriodo(c, semanal ? "semana" : "dia"), valores: Object.fromEntries(ids.map((i) => [i, 0])), total: 0 });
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

/** Los n con más cantidad y el resto sumado en «Otros» (si hay más de n). */
export function topConOtros<T extends { nombre: string; cantidad: number }>(items: T[], n: number): { nombre: string; cantidad: number }[] {
  const orden = [...items].sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"));
  if (orden.length <= n) return orden;
  return [...orden.slice(0, n), { nombre: "Otros", cantidad: orden.slice(n).reduce((s, x) => s + x.cantidad, 0) }];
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
  ok(sem.filas[0].periodo === "Semana del 07/12/2026" && sem.filas[0].cantidad === 3, "primera semana suma 3");
  ok(agrupar(filas, { granularidad: "total", claves: [], filtros: { modelo: new Set(["PURA"]) } }).total === 1, "filtro por modelo");
  ok(agrupar(filas, { granularidad: "mes", claves: [], incluirAccesorios: true }).total === 5, "incluye accesorios");

  // Serie por día con ceros y por acabado.
  const dias = modulosPorDia(filas, "2026-12-07", "2026-12-10", {});
  ok(dias.length === 4 && dias[1].total === 0 && dias[2].valores.Melamina === 2 && dias[0].titulo === "07/12/2026", "serie diaria con ceros");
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
  // Eje.
  ok(escalaEje(0).max === 1 && escalaEje(7).max === 8 && escalaEje(23).max === 30 && escalaEje(100).max === 100 && escalaEje(101).max === 150, "escala del eje");
}
