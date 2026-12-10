"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ColumnFilter } from "@/components/column-filter";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaCorta } from "@/modules/planilla/lib/estaciones";
import { ACABADOS, agrupar, CLAVES, COLOR_ACABADO, ETIQUETA_CLAVE, modulosPorDia, opcionesDe, pedidosPorDia, promedioPorDiaActivo, topConOtros, type Barra, type Clave } from "../lib/indicadores";
import { formatoHora } from "../lib/formato";
import type { IndicadoresDTO } from "../types/calidad.types";
import { GraficoBarras } from "./grafico-barras";
import { TablaDetallada } from "./tabla-detallada";

const SERIES_ACABADO = ACABADOS.map((a) => ({ id: a, nombre: a, color: COLOR_ACABADO[a] }));
const SERIE_PEDIDOS = [{ id: "Pedidos", nombre: "Pedidos terminados", color: "var(--chart-1)" }];
const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border p-3">
      <span className="text-sm text-muted-foreground">{titulo}</span>
      <span className="text-3xl font-semibold tabular-nums">{valor}</span>
      {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
    </div>
  );
}

/** Resumen en texto de un gráfico, para lectores de pantalla. */
function resumen(nombre: string, barras: Barra[], desde: string, hasta: string, unidad: string): string {
  const total = barras.reduce((s, b) => s + b.total, 0);
  const pico = barras.reduce<Barra | null>((m, b) => (b.total > (m?.total ?? 0) ? b : m), null);
  return `${nombre} del ${fechaCorta(desde)} al ${fechaCorta(hasta)}: ${total} ${unidad} en total${pico ? `; el máximo fue ${pico.titulo.toLowerCase()} con ${pico.total}` : ""}.`;
}

// Barras horizontales con cantidad y porcentaje. Los números están en el texto, así que se lee sin ver el color.
function Desglose({ titulo, items, color }: { titulo: string; items: { nombre: string; cantidad: number; color?: string }[]; color: string }) {
  const total = items.reduce((s, i) => s + i.cantidad, 0);
  const max = Math.max(1, ...items.map((i) => i.cantidad));
  return (
    <section aria-label={titulo} className="flex flex-col gap-2 rounded-lg border p-4">
      <h3 className="text-sm font-semibold">{titulo}</h3>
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

// Panel de indicadores de Fin de línea (diseño.md §23.14). Los filtros valen para todo el panel.
export function IndicadoresCalidad({ datos }: { datos: IndicadoresDTO }) {
  const [filtros, setFiltros] = useState<Partial<Record<Clave, Set<string> | null>>>({});
  const [incluirAccesorios, setIncluirAccesorios] = useState(false);

  const filtrosActivos = useMemo(() => Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)) as Partial<Record<Clave, Set<string>>>, [filtros]);
  const opciones = useMemo(() => Object.fromEntries(CLAVES.map((c) => [c, opcionesDe(datos.controles, c)])) as Record<Clave, string[]>, [datos.controles]);

  const o = useMemo(() => ({ filtros: filtrosActivos, incluirAccesorios }), [filtrosActivos, incluirAccesorios]);
  const calc = useMemo(() => {
    const modulos = agrupar(datos.controles, { granularidad: "total", claves: [], ...o }).total;
    const porDia = agrupar(datos.controles, { granularidad: "dia", claves: [], ...o }).filas;
    const accesorios = agrupar(datos.controles.filter((f) => f.es_accesorio), { granularidad: "total", claves: [], filtros: filtrosActivos, incluirAccesorios: true }).total;
    const lista = (clave: Clave) => agrupar(datos.controles, { granularidad: "total", claves: [clave], ...o }).filas.map((f) => ({ nombre: f.valores[0], cantidad: f.cantidad }));
    const acabados = lista("terminacion").map((i) => ({ nombre: i.nombre === "Sin terminación" ? "Sin acabado" : i.nombre, cantidad: i.cantidad }));
    return {
      modulos,
      promedio: promedioPorDiaActivo(porDia.map((f) => ({ total: f.cantidad }))),
      accesorios,
      pedidosFinLinea: agrupar(datos.controles, { granularidad: "total", claves: ["pedido"], ...o }).filas.length,
      acabados: ACABADOS.map((a) => ({ nombre: a, cantidad: acabados.find((x) => x.nombre === a)?.cantidad ?? 0, color: COLOR_ACABADO[a] })).filter((x) => x.cantidad > 0),
      modelos: topConOtros(lista("modelo"), 8),
      catalogos: lista("catalogo").sort((a, b) => b.cantidad - a.cantidad),
    };
  }, [datos.controles, o, filtrosActivos]);

  const pedidosTerminados = useMemo(() => datos.pedidos_terminados.filter((p) => !filtrosActivos.pedido || filtrosActivos.pedido.has(p.pedido_codigo)), [datos.pedidos_terminados, filtrosActivos]);
  const barrasModulos = useMemo(() => modulosPorDia(datos.controles, datos.desde, datos.hasta, o), [datos, o]);
  const barrasPedidos = useMemo(() => pedidosPorDia(pedidosTerminados.map((p) => p.fecha), datos.desde, datos.hasta), [pedidosTerminados, datos.desde, datos.hasta]);
  const semanal = barrasModulos[0]?.titulo.startsWith("Semana") ?? false;
  const unidadTiempo = semanal ? "semana" : "día";
  const reclamosModulos = datos.reclamos.reduce((s, r) => s + r.modulos, 0);
  const hayFiltros = Object.keys(filtrosActivos).length > 0;

  return (
    <div className="flex flex-col gap-6">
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

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tarjeta titulo="Módulos terminados" valor={String(calc.modulos)} nota="Controlados en Fin de línea" />
        <Tarjeta titulo="Pedidos terminados" valor={String(pedidosTerminados.length)} />
        <Tarjeta titulo="Promedio por día" valor={nf.format(calc.promedio)} nota="Módulos, en días con actividad" />
        <Tarjeta titulo="Pasaron por Fin de línea" valor={String(calc.pedidosFinLinea)} nota="Pedidos con algún módulo controlado" />
        <Tarjeta titulo="Accesorios controlados" valor={String(calc.accesorios)} />
        <Tarjeta titulo="Módulos en reclamos" valor={String(reclamosModulos)} />
      </section>

      <section aria-label="Módulos terminados" className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">Módulos terminados por {unidadTiempo}</h2>
        <GraficoBarras barras={barrasModulos} series={SERIES_ACABADO} unidad="módulos" ariaLabel={resumen(`Módulos terminados por ${unidadTiempo}, según acabado`, barrasModulos, datos.desde, datos.hasta, "módulos")} />
      </section>

      <section aria-label="Pedidos terminados por día" className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">Pedidos terminados por {unidadTiempo}</h2>
        <GraficoBarras barras={barrasPedidos} series={SERIE_PEDIDOS} unidad="pedidos" ariaLabel={resumen(`Pedidos terminados por ${unidadTiempo}`, barrasPedidos, datos.desde, datos.hasta, "pedidos")} />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Desglose titulo="Módulos por acabado" items={calc.acabados} color="var(--chart-1)" />
        <Desglose titulo="Módulos por modelo" items={calc.modelos} color="var(--chart-1)" />
        <Desglose titulo="Módulos por catálogo" items={calc.catalogos} color="var(--chart-1)" />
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
                    <TableCell>{fechaCorta(p.fecha)}</TableCell>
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
                  <TableHead className="text-right">Módulos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {datos.reclamos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                      Ningún reclamo en este período.
                    </TableCell>
                  </TableRow>
                )}
                {datos.reclamos.map((r) => (
                  <TableRow key={`${r.fecha}-${r.codigo}`}>
                    <TableCell>{fechaCorta(r.fecha)}</TableCell>
                    <TableCell className="font-medium">{r.codigo}</TableCell>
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
