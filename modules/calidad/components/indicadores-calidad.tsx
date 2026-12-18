"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";
import { cn } from "cn";
import { ColumnFilter } from "@/components/column-filter";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ACABADOS, agrupar, CLAVES, cruzaAnio, COLOR_ACABADO, DESCANSO_FIN_MIN, DESCANSO_INICIO_MIN, diasTrabajados, ETIQUETA_CLAVE, filasModulos, formatoDiaCorto, formatoHoras, formatoRango, HORAS_POR_DIA, JORNADA_FIN_MIN,
  JORNADA_INICIO_MIN, modulosReclamados, modulosSegmentados, opcionesDe, pasaFiltros, pedidosPorDia, periodoAnterior, reclamosConRecorte, reclamosSegmentados, seriesModelo, soloActivas, tasaReclamo, variacion, type Barra, type Clave, type SegReclamo,
} from "../lib/indicadores";
import { formatoHora, plural, resumenDetalle } from "../lib/formato";
import type { IndicadoresDTO } from "../types/calidad.types";
import { GraficoBarras } from "./grafico-barras";
import { TablaDetallada } from "./tabla-detallada";

const SERIE_PEDIDOS = [{ id: "Pedidos", nombre: "Pedidos terminados", color: "var(--chart-1)" }];
const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
const hhmm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
const SIN_ANTERIOR = "Sin datos del período anterior para comparar";

type Sentido = "sube" | "baja";

/** Qué conviene: texto con ícono, no solo color. */
function Conviene({ sentido }: { sentido: Sentido }) {
  const Icono = sentido === "sube" ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icono className="size-3.5" aria-hidden /> Conviene que {sentido === "sube" ? "suba" : "baje"}
    </span>
  );
}

interface Comparacion {
  /** Texto cuando no se puede comparar (sin datos o error al cargar); si está, se muestra solo eso. */
  sin?: string;
  /** Valor anterior ya formateado («—» si no está definido). */
  anterior?: string;
  /** Cambio con signo (porcentaje o puntos); null = no se calcula. */
  cambio?: number | null;
  /** «%» o «pp» (puntos porcentuales). */
  unidad?: string;
  /** Anterior en 0 y actual mayor («subió desde 0»), o actual en 0 y anterior mayor («bajó a 0»): sin %. */
  modo?: "desde0" | "a0";
  /** El valor actual o el anterior no está definido (0 días trabajados). */
  indefinido?: boolean;
}

function Variacion({ cmp, sentido }: { cmp: Comparacion; sentido?: Sentido }) {
  if (cmp.sin) return <span className="text-xs text-muted-foreground">{cmp.sin}</span>;
  const c = cmp.cambio ?? null;
  const cero = !cmp.modo && c !== null && Math.abs(c) < 0.05;
  const sube = cmp.modo ? cmp.modo === "desde0" : c !== null && c > 0;
  const neutra = cmp.indefinido || cero || (!cmp.modo && c === null);
  const buena = neutra || !sentido ? null : sube === (sentido === "sube");
  const Icono = neutra ? MinusIcon : sube ? ArrowUpIcon : ArrowDownIcon;
  const texto = cmp.indefinido ? "—" : cmp.modo === "desde0" ? "Subió desde 0" : cmp.modo === "a0" ? "Bajó a 0" : cero ? "Sin cambio" : c === null ? "Sin variación" : `${c > 0 ? "+" : "−"}${nf.format(Math.abs(c))} ${cmp.unidad ?? "%"}`;
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <span className="text-muted-foreground">Período anterior: <span className="font-medium tabular-nums text-foreground">{cmp.anterior}</span></span>
      {!cmp.indefinido && (
        <span className={cn("inline-flex items-center gap-1 font-medium tabular-nums", buena === true && "text-green-700 dark:text-green-400", buena === false && "text-red-700 dark:text-red-400", buena === null && "text-muted-foreground")}>
          <Icono className="size-3.5" aria-hidden />
          {texto}
          {/* Solo el color dice si mejoró (pedido del usuario: «peor» asusta); el texto queda para lectores de pantalla. */}
          {buena !== null && <span className="sr-only">{buena ? " (mejor)" : " (peor)"}</span>}
        </span>
      )}
    </div>
  );
}

function Tarjeta({ titulo, formula, valor, sentido, cmp, nota }: { titulo: string; formula: string; valor: string; sentido?: Sentido; cmp: Comparacion; nota?: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border p-3">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      <p className="text-xs text-muted-foreground">{formula}</p>
      <span className="text-3xl font-semibold tabular-nums">{valor}</span>
      {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
      {sentido && <Conviene sentido={sentido} />}
      <Variacion cmp={cmp} sentido={sentido} />
    </div>
  );
}

interface Metricas {
  modulos: number;
  pedidos: number;
  /** Días que trabajó la planta (sin filtros). */
  dias: number;
  /** null = indefinido (0 días trabajados o 0 módulos). */
  porDia: number | null;
  porHora: number | null;
  horas: number;
  reclamos: number;
  reclamosModulos: number;
  reclamosRecorte: number;
  /** Módulos reclamados cada 100 módulos controlados (controlados de la planta, sin filtros ni accesorios); null si no hubo controles. */
  tasa: number | null;
  noCargado: number | null;
  accesorios: number;
  pedidosFinLinea: number;
}

// A CONFIRMAR: «días trabajados» y «horas productivas» son los de la PLANTA: todos los controles no accesorios del período, sin filtros.
// Con filtros, «módulos por día» y «por hora» dividen los módulos filtrados por esos días de planta (no por los días en que se controló ese modelo, p. ej.).
function metricas(d: IndicadoresDTO, o: { filtros: Partial<Record<Clave, Set<string>>>; incluirAccesorios: boolean }): Metricas {
  const filas = filasModulos(d.controles, o);
  const modulos = filas.reduce((s, f) => s + f.cantidad, 0);
  const dias = diasTrabajados(filasModulos(d.controles, {}));
  const horas = dias * HORAS_POR_DIA;
  const noCargado = filas.filter((f) => !f.en_app).reduce((s, f) => s + f.cantidad, 0);
  return {
    modulos,
    pedidos: d.pedidos_terminados.filter((p) => !o.filtros.pedido || o.filtros.pedido.has(p.pedido_codigo)).length,
    dias,
    porDia: dias ? modulos / dias : null,
    porHora: horas ? modulos / horas : null,
    horas,
    reclamos: d.reclamos.length,
    reclamosModulos: modulosReclamados(d.reclamos),
    reclamosRecorte: reclamosConRecorte(d.reclamos),
    tasa: tasaReclamo(modulosReclamados(d.reclamos), filasModulos(d.controles, {}).reduce((s, f) => s + f.cantidad, 0)),
    noCargado: modulos ? (noCargado / modulos) * 100 : null,
    accesorios: d.controles.filter((f) => f.es_accesorio && pasaFiltros(f, o.filtros)).reduce((s, f) => s + f.cantidad, 0),
    pedidosFinLinea: new Set(filas.map((f) => f.pedido_codigo)).size,
  };
}

/** Resumen en texto de un gráfico, para lectores de pantalla. */
function resumen(nombre: string, barras: Barra[], desde: string, hasta: string, unidad: string): string {
  const total = barras.reduce((s, b) => s + b.total, 0);
  const pico = barras.reduce<Barra | null>((m, b) => (b.total > (m?.total ?? 0) ? b : m), null);
  return `${nombre}, ${formatoRango(desde, hasta)}: ${total} ${unidad} en total${pico ? `; el máximo fue ${pico.titulo.toLowerCase()} con ${pico.total}` : ""}.`;
}

// Barras horizontales con cantidad y porcentaje. Los números están en el texto, así que se lee sin ver el color.
function Desglose({ titulo, formula, items, color }: { titulo: string; formula: string; items: { nombre: string; cantidad: number; color?: string }[]; color: string }) {
  const total = items.reduce((s, i) => s + i.cantidad, 0);
  const max = Math.max(1, ...items.map((i) => i.cantidad));
  return (
    <section aria-label={titulo} className="flex flex-col gap-2 rounded-lg border p-4">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      <p className="text-xs text-muted-foreground">{formula}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin datos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((i) => (
            <li key={i.nombre} className="flex flex-col gap-1 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate">{i.nombre}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium">{i.cantidad}</span> <span className="text-muted-foreground">· {Math.round((i.cantidad / total) * 100)} %</span>
                </span>
              </div>
              <div aria-hidden className="h-2.5 rounded-sm bg-muted">
                <div className="h-full rounded-r-[4px]" style={{ width: `${(i.cantidad / max) * 100}%`, minWidth: 4, background: i.color ?? color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Panel de indicadores de Fin de línea (diseño.md §23.14). Los filtros valen para todo el panel; `anterior` es el período previo de igual duración (null = no se pudo cargar).
export function IndicadoresCalidad({ datos, anterior }: { datos: IndicadoresDTO; anterior: IndicadoresDTO | null }) {
  const [filtros, setFiltros] = useState<Partial<Record<Clave, Set<string> | null>>>({});
  const [incluirAccesorios, setIncluirAccesorios] = useState(false);
  const [segmento, setSegmento] = useState<"modelo" | "acabado">("modelo");
  const [segReclamo, setSegReclamo] = useState<SegReclamo>("total");

  const filtrosActivos = useMemo(() => Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)) as Partial<Record<Clave, Set<string>>>, [filtros]);
  const opciones = useMemo(() => Object.fromEntries(CLAVES.map((c) => [c, opcionesDe(datos.controles, c)])) as Record<Clave, string[]>, [datos.controles]);

  const o = useMemo(() => ({ filtros: filtrosActivos, incluirAccesorios }), [filtrosActivos, incluirAccesorios]);
  const actual = useMemo(() => metricas(datos, o), [datos, o]);
  const previo = useMemo(() => (anterior ? metricas(anterior, o) : null), [anterior, o]);
  const hayAnterior = !!anterior && (anterior.controles.length > 0 || anterior.pedidos_terminados.length > 0 || anterior.reclamos.length > 0);
  const per = periodoAnterior(datos.desde, datos.hasta);
  const motivoSin = anterior === null ? "No se pudo cargar el período anterior: se muestran los valores sin comparar" : SIN_ANTERIOR;
  const conAnio = cruzaAnio(datos.desde, datos.hasta);

  const calc = useMemo(() => {
    const lista = (clave: Clave) => agrupar(datos.controles, { granularidad: "total", claves: [clave], ...o }).filas.map((f) => ({ nombre: f.valores[0], cantidad: f.cantidad }));
    const acabados = lista("terminacion").map((i) => ({ nombre: i.nombre === "Sin terminación" ? "Sin acabado" : i.nombre, cantidad: i.cantidad }));
    // Mismos modelos y colores que el gráfico (ranking del período entero, sin filtros); el resto, «Otros».
    const colorModelo = new Map(seriesModelo(datos.controles).map((s) => [s.id, s.color]));
    const porModelo = new Map<string, number>();
    for (const m of lista("modelo")) {
      const k = colorModelo.has(m.nombre) ? m.nombre : "Otros";
      porModelo.set(k, (porModelo.get(k) ?? 0) + m.cantidad);
    }
    const modelos = [...porModelo].map(([nombre, cantidad]) => ({ nombre, cantidad, color: colorModelo.get(nombre) })).sort((x, y) => (x.nombre === "Otros" ? 1 : y.nombre === "Otros" ? -1 : y.cantidad - x.cantidad));
    return {
      acabados: ACABADOS.map((a) => ({ nombre: a, cantidad: acabados.find((x) => x.nombre === a)?.cantidad ?? 0, color: COLOR_ACABADO[a] })).filter((x) => x.cantidad > 0),
      modelos,
      catalogos: lista("catalogo").sort((a, b) => b.cantidad - a.cantidad),
    };
  }, [datos.controles, o]);

  const pedidosTerminados = useMemo(() => datos.pedidos_terminados.filter((p) => !filtrosActivos.pedido || filtrosActivos.pedido.has(p.pedido_codigo)), [datos.pedidos_terminados, filtrosActivos]);
  const { barras: barrasModulos, series: seriesModulos } = useMemo(() => modulosSegmentados(datos.controles, datos.desde, datos.hasta, o, segmento), [datos, o, segmento]);
  const barrasPedidos = useMemo(() => pedidosPorDia(pedidosTerminados.map((p) => p.fecha), datos.desde, datos.hasta), [pedidosTerminados, datos.desde, datos.hasta]);
  const semanal = barrasModulos[0]?.titulo.startsWith("Semana") ?? false;
  const unidadTiempo = semanal ? "semana" : "día";
  const reclamosModulos = modulosReclamados(datos.reclamos);
  const { barras: barrasReclamos, series: seriesReclamos } = useMemo(() => reclamosSegmentados(datos.reclamos, datos.controles, datos.desde, datos.hasta, segReclamo), [datos, segReclamo]);
  const hayFiltros = Object.keys(filtrosActivos).length > 0;

  // Comparación de cada tarjeta contra el período anterior (null = no hay datos para comparar).
  const comparar = (sel: (m: Metricas) => number | null, fmt: (n: number) => string, puntos = false): Comparacion => {
    if (!previo || !hayAnterior) return { sin: motivoSin };
    const a = sel(actual), p = sel(previo);
    if (a === null || p === null) return { anterior: p === null ? "—" : fmt(p), indefinido: true };
    if (puntos) return { anterior: fmt(p), cambio: a - p, unidad: "pp" };
    if (p === 0 && a > 0) return { anterior: fmt(p), modo: "desde0" };
    if (a === 0 && p > 0) return { anterior: fmt(p), modo: "a0" };
    return { anterior: fmt(p), cambio: variacion(a, p) };
  };
  const entero = (n: number) => String(n);
  const jornada = `lunes a viernes de ${hhmm(JORNADA_INICIO_MIN)} a ${hhmm(JORNADA_FIN_MIN)}, menos el descanso de ${hhmm(DESCANSO_INICIO_MIN)} a ${hhmm(DESCANSO_FIN_MIN)}`;
  const horasTxt = formatoHoras(HORAS_POR_DIA);

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Período analizado" className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-3 text-sm">
        <p>
          <span className="font-semibold">Período analizado:</span> {formatoRango(datos.desde, datos.hasta)}
        </p>
        <p className="text-muted-foreground">
          Se compara con el período anterior de igual duración: {formatoRango(per.desde, per.hasta)}.{!hayAnterior && ` ${motivoSin}.`}
        </p>
      </section>

      <section aria-label="Filtros" className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border p-3 text-sm">
        <h2 className="font-semibold">Filtros</h2>
        {CLAVES.map((c) => (
          <span key={c} className="inline-flex items-center gap-1">
            {ETIQUETA_CLAVE[c]}
            <ColumnFilter label={ETIQUETA_CLAVE[c]} options={opciones[c]} selected={filtros[c] ?? null} onChange={(s) => setFiltros((p) => ({ ...p, [c]: s }))} />
            {filtros[c] && <span className="text-xs text-muted-foreground">({filtros[c].size} de {opciones[c].length})</span>}
          </span>
        ))}
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-primary" checked={incluirAccesorios} onChange={(e) => setIncluirAccesorios(e.target.checked)} />
          Incluir accesorios (no son módulos)
        </label>
        {hayFiltros && (
          <button type="button" onClick={() => setFiltros({})} className="min-h-11 underline underline-offset-4">
            Quitar filtros
          </button>
        )}
      </section>

      <section aria-label="Resumen" className="flex flex-col gap-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Tarjeta titulo="Módulos controlados" formula="Módulos que Calidad controló en Fin de línea" valor={String(actual.modulos)} sentido="sube" cmp={comparar((m) => m.modulos, entero)} />
          <Tarjeta titulo="Pedidos terminados" formula="Pedidos que Calidad dio por terminados" valor={String(actual.pedidos)} sentido="sube" cmp={comparar((m) => m.pedidos, entero)} />
          <Tarjeta titulo="Pasaron por Fin de línea" formula="Pedidos con al menos un módulo controlado" valor={String(actual.pedidosFinLinea)} sentido="sube" cmp={comparar((m) => m.pedidosFinLinea, entero)} />
          <Tarjeta titulo="Accesorios controlados" formula="Accesorios que Calidad controló (no cuentan como módulos)" valor={String(actual.accesorios)} sentido="sube" cmp={comparar((m) => m.accesorios, entero)} />
          <Tarjeta titulo="Días trabajados" formula="Días en que la planta controló al menos un módulo (no depende de los filtros)" valor={String(actual.dias)} cmp={comparar((m) => m.dias, entero)} />
          <Tarjeta titulo="Módulos por día trabajado" formula="Módulos controlados ÷ días trabajados de la planta (sin filtros)" valor={actual.porDia === null ? "—" : nf.format(actual.porDia)} sentido="sube" cmp={comparar((m) => m.porDia, (n) => nf.format(n))} />
          <Tarjeta
            titulo="Módulos por hora productiva"
            formula={`Módulos controlados ÷ (días trabajados de la planta × ${horasTxt})`}
            valor={actual.porHora === null ? "—" : nf2.format(actual.porHora)}
            sentido="sube"
            cmp={comparar((m) => m.porHora, (n) => nf2.format(n))}
            nota={`${actual.dias} días × ${horasTxt} = ${nf.format(actual.horas)} h productivas`}
          />
          <Tarjeta
            titulo="Reclamos"
            formula="Reclamos con fecha dentro del período y módulos que incluyen"
            valor={String(actual.reclamos)}
            nota={`${plural(actual.reclamosModulos, "módulo", "módulos")} en reclamos`}
            sentido="baja"
            cmp={(() => {
              const c = comparar((m) => m.reclamos, entero);
              return previo && c.anterior !== undefined && !c.indefinido ? { ...c, anterior: `${previo.reclamos} (${plural(previo.reclamosModulos, "módulo", "módulos")})` } : c;
            })()}
          />
          <Tarjeta titulo="Módulos reclamados" formula="Suma de los módulos de los reclamos con fecha dentro del período" valor={String(actual.reclamosModulos)} sentido="baja" cmp={comparar((m) => m.reclamosModulos, entero)} />
          <Tarjeta
            titulo="Tasa de reclamo"
            formula="Módulos reclamados cada 100 módulos controlados (módulos reclamados ÷ módulos controlados × 100; sin filtros)"
            valor={actual.tasa === null ? "—" : nf2.format(actual.tasa)}
            sentido="baja"
            cmp={comparar((m) => m.tasa, (n) => nf2.format(n))}
          />
          <Tarjeta titulo="Reclamos con pedido de recorte" formula="Reclamos en los que hubo que volver a cortar piezas (tienen pedido de recorte en TeoWin)" valor={String(actual.reclamosRecorte)} nota={`${actual.reclamos - actual.reclamosRecorte} solo con código HT`} sentido="baja" cmp={comparar((m) => m.reclamosRecorte, entero)} />
          <Tarjeta titulo="Módulos de pedidos no cargados" formula="Módulos de pedidos que no están cargados en la app ÷ módulos controlados" valor={actual.noCargado === null ? "—" : `${nf.format(actual.noCargado)} %`} sentido="baja" cmp={comparar((m) => m.noCargado, (n) => `${nf.format(n)} %`, true)} />
        </div>
        <p className="text-xs text-muted-foreground">
          Jornada: {jornada} = {horasTxt} por día trabajado. Los porcentajes comparan contra el período anterior; en «no cargados» se muestra la diferencia en puntos porcentuales (pp).
        </p>
      </section>

      <section aria-label="Módulos controlados" className="flex flex-col gap-2 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">Módulos controlados por {unidadTiempo}</h2>
            <p className="text-sm text-muted-foreground">Módulos controlados cada {unidadTiempo}, partidos {segmento === "modelo" ? "por modelo" : "por acabado"}.</p>
            <Conviene sentido="sube" />
          </div>
          <div role="group" aria-label="Partir por" className="flex gap-2">
            {(["modelo", "acabado"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={segmento === v}
                onClick={() => setSegmento(v)}
                className={cn("h-11 rounded-full border px-5 text-sm font-medium", segmento === v ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
              >
                Por {v}
              </button>
            ))}
          </div>
        </div>
        <GraficoBarras barras={soloActivas(barrasModulos)} series={seriesModulos} unidad="módulos" ariaLabel={resumen(`Módulos controlados por ${unidadTiempo}, según ${segmento}`, barrasModulos, datos.desde, datos.hasta, "módulos")} />
      </section>

      <section aria-label="Pedidos terminados por día" className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">Pedidos terminados por {unidadTiempo}</h2>
        <p className="text-sm text-muted-foreground">Pedidos que Calidad dio por terminados cada {unidadTiempo}.</p>
        <Conviene sentido="sube" />
        <GraficoBarras barras={soloActivas(barrasPedidos)} series={SERIE_PEDIDOS} unidad="pedidos" ariaLabel={resumen(`Pedidos terminados por ${unidadTiempo}`, barrasPedidos, datos.desde, datos.hasta, "pedidos")} />
      </section>

      <section aria-label="Módulos reclamados" className="flex flex-col gap-2 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">Módulos reclamados por {unidadTiempo}</h2>
            <p className="text-sm text-muted-foreground">
              Módulos de los reclamos de cada {unidadTiempo}
              {segReclamo === "total" ? "" : `, partidos por ${segReclamo === "origen" ? "origen (con pedido de recorte o solo con código HT)" : segReclamo === "modelo" ? "modelo (los 5 principales y «Otros»)" : segReclamo}`}. Los reclamos cargados antes del detalle figuran como «Sin detalle». Los reclamos no se filtran por catálogo, modelo ni acabado.
            </p>
            <Conviene sentido="baja" />
            <p className="text-xs text-muted-foreground">
              Período anterior: <span className="font-medium tabular-nums text-foreground">{previo && hayAnterior ? previo.reclamosModulos : "—"}</span> módulos reclamados (la variación está en la tarjeta «Módulos reclamados»).
            </p>
          </div>
          <div role="group" aria-label="Partir reclamos por" className="flex flex-wrap gap-2">
            {(["total", "tipo", "acabado", "modelo", "origen"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={segReclamo === v}
                onClick={() => setSegReclamo(v)}
                className={cn("h-11 rounded-full border px-5 text-sm font-medium", segReclamo === v ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
              >
                {v === "total" ? "Total" : `Por ${v}`}
              </button>
            ))}
          </div>
        </div>
        <GraficoBarras barras={soloActivas(barrasReclamos)} series={seriesReclamos} unidad="módulos reclamados" ariaLabel={resumen(`Módulos reclamados por ${unidadTiempo}, ${segReclamo === "total" ? "en total" : `según ${segReclamo}`}`, barrasReclamos, datos.desde, datos.hasta, "módulos reclamados")} />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Desglose titulo="Módulos por acabado" formula="Módulos de cada acabado ÷ módulos controlados" items={calc.acabados} color="var(--chart-1)" />
        <Desglose titulo="Módulos por modelo" formula="Módulos de cada modelo ÷ módulos controlados" items={calc.modelos} color="var(--chart-1)" />
        <Desglose titulo="Módulos por catálogo" formula="Módulos de cada catálogo ÷ módulos controlados" items={calc.catalogos} color="var(--chart-1)" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Pedidos terminados" className="flex min-w-0 flex-col gap-2">
          <h2 className="text-lg font-semibold">Pedidos terminados ({pedidosTerminados.length})</h2>
          <div className="max-h-96 overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Hora</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pedidosTerminados.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      Ningún pedido terminado en este período.
                    </TableCell>
                  </TableRow>
                )}
                {pedidosTerminados.map((p) => (
                  <TableRow key={`${p.fecha}-${p.pedido_codigo}`}>
                    <TableCell>{formatoDiaCorto(p.fecha, conAnio)}</TableCell>
                    <TableCell className="font-medium">
                      {p.pedido_id ? (
                        <Link href={`/pedidos/${p.pedido_id}`} className="inline-flex min-h-10 items-center underline underline-offset-4 hover:text-primary" title="Ver el detalle del pedido">
                          {p.pedido_codigo}
                        </Link>
                      ) : (
                        p.pedido_codigo
                      )}
                    </TableCell>
                    <TableCell>{p.cliente ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{formatoHora(p.confirmado_en)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <section aria-label="Reclamos" className="flex min-w-0 flex-col gap-2">
          <h2 className="text-lg font-semibold">
            Reclamos ({datos.reclamos.length}) · {reclamosModulos} {reclamosModulos === 1 ? "módulo" : "módulos"}
          </h2>
          <div className="max-h-96 overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Reclamo</TableHead>
                  <TableHead>Pedido de recorte</TableHead>
                  <TableHead className="text-right">Módulos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {datos.reclamos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      Ningún reclamo en este período.
                    </TableCell>
                  </TableRow>
                )}
                {datos.reclamos.map((r) => (
                  <TableRow key={`${r.fecha}-${r.codigo}`}>
                    <TableCell>{formatoDiaCorto(r.fecha, conAnio)}</TableCell>
                    <TableCell className="font-medium">
                      {r.codigo}
                      <span className="block text-xs font-normal text-muted-foreground">{resumenDetalle(r.detalle)}</span>
                    </TableCell>
                    <TableCell>{r.pedido_recorte ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.modulos}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">Los reclamos no se filtran por catálogo, modelo ni acabado.</p>
        </section>
      </div>

      <details className="rounded-lg border p-4">
        <summary className="min-h-11 cursor-pointer text-lg font-semibold leading-[2.75rem]">Ver tabla detallada</summary>
        <div className="mt-3">
          <TablaDetallada controles={datos.controles} desde={datos.desde} hasta={datos.hasta} filtros={filtrosActivos} incluirAccesorios={incluirAccesorios} />
        </div>
      </details>
    </div>
  );
}
