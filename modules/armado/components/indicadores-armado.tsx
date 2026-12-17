"use client";

import { useMemo } from "react";
import Link from "next/link";
import { GraficoBarras } from "@/modules/calidad/components/grafico-barras";
import { formatoRango, serieTemporal } from "@/modules/calidad/lib/indicadores";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { COLOR_TIPO_ARMADO, ETIQUETA_TIPO_ARMADO, TIPOS_ARMADO, formatoDuracion } from "../lib/formato";
import type { ArmadoIndicadoresDTO } from "../types/armado.types";

const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
// Los módulos «Otros» (no se arman) no entran en el armado: se cuentan aparte.
const ARMABLES = TIPOS_ARMADO.filter((t) => t !== "OTRO");
const SERIES = ARMABLES.map((t) => ({ id: t, nombre: ETIQUETA_TIPO_ARMADO[t], color: COLOR_TIPO_ARMADO[t] }));

function Tarjeta({ titulo, formula, valor, nota }: { titulo: string; formula: string; valor: string; nota?: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border p-3">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      <p className="text-xs text-muted-foreground">{formula}</p>
      <span className="text-3xl font-semibold tabular-nums">{valor}</span>
      {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
    </div>
  );
}

// Barras horizontales con cantidad y porcentaje: los números están en el texto, así que se lee sin ver el color.
function Desglose({ titulo, formula, items }: { titulo: string; formula: string; items: { nombre: string; cantidad: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.cantidad, 0);
  const max = Math.max(1, ...items.map((i) => i.cantidad));
  return (
    <section aria-label={titulo} className="flex flex-col gap-2 rounded-lg border p-4">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      <p className="text-xs text-muted-foreground">{formula}</p>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">Sin datos.</p> : (
        <ul className="flex flex-col gap-2">
          {items.map((i) => (
            <li key={i.nombre} className="flex flex-col gap-1 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate">{i.nombre}</span>
                <span className="shrink-0 tabular-nums"><span className="font-medium">{i.cantidad}</span> <span className="text-muted-foreground">· {Math.round((i.cantidad / total) * 100)} %</span></span>
              </div>
              <div aria-hidden className="h-2.5 rounded-sm bg-muted">
                <div className="h-full rounded-r-[4px]" style={{ width: `${(i.cantidad / max) * 100}%`, minWidth: 4, background: i.color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Indicadores de Armado (diseño.md §24.6): módulos y cajones por día y por tipo, por pedido, reprocesos y reclamos.
export function IndicadoresArmado({ datos }: { datos: ArmadoIndicadoresDTO }) {
  const c = useMemo(() => {
    const armados = datos.modulos.filter((m) => m.tipo_armado !== "OTRO");
    const modulos = armados.reduce((s, m) => s + m.cantidad, 0);
    const cajones = armados.reduce((s, m) => s + m.cajones, 0);
    const dias = new Set(armados.filter((m) => m.cantidad > 0).map((m) => m.fecha)).size;
    const barras = serieTemporal(armados.map((m) => ({ fecha: m.fecha, serie: m.tipo_armado, cantidad: m.cantidad })), datos.desde, datos.hasta, ARMABLES);
    const porTipo = ARMABLES.map((t) => ({ nombre: ETIQUETA_TIPO_ARMADO[t], cantidad: armados.filter((m) => m.tipo_armado === t).reduce((s, m) => s + m.cantidad, 0), color: COLOR_TIPO_ARMADO[t] })).filter((i) => i.cantidad > 0);
    const pedidos = new Map<string, { modulos: number; cajones: number; enApp: boolean }>();
    for (const m of armados) {
      const p = pedidos.get(m.pedido_codigo) ?? { modulos: 0, cajones: 0, enApp: m.en_app };
      p.modulos += m.cantidad;
      p.cajones += m.cajones;
      pedidos.set(m.pedido_codigo, p);
    }
    return {
      modulos, cajones, dias, barras, porTipo,
      pedidos: [...pedidos].sort((a, b) => b[1].modulos - a[1].modulos),
      otrosModulos: datos.modulos.filter((m) => m.tipo_armado === "OTRO").reduce((s, m) => s + m.cantidad, 0),
      reprocesos: datos.reprocesos.reduce((s, r) => s + r.registros, 0),
      piezas: datos.reprocesos.reduce((s, r) => s + r.piezas, 0),
      reclamos: new Set(datos.reclamos.map((r) => r.codigo_reclamo)).size,
      modulosReclamo: datos.reclamos.reduce((s, r) => s + r.modulos, 0),
      minutosOtros: datos.otros.reduce((s, o) => s + o.minutos, 0),
    };
  }, [datos]);

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Resumen" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Tarjeta titulo="Módulos armados" formula="Escaneos Normales vigentes de módulos que se arman" valor={String(c.modulos)} nota={c.otrosModulos > 0 ? `Además, ${c.otrosModulos} en Otros (no se arman)` : undefined} />
        <Tarjeta titulo="Cajones" formula="Suma de los cajones de los módulos armados" valor={String(c.cajones)} />
        <Tarjeta titulo="Promedio por día" formula="Módulos armados ÷ días con armado" valor={c.dias ? nf.format(c.modulos / c.dias) : "—"} nota={`${c.dias} ${c.dias === 1 ? "día" : "días"} con armado`} />
        <Tarjeta titulo="Reprocesos" formula="Registros de reproceso y piezas reprocesadas" valor={String(c.reprocesos)} nota={`${c.piezas} ${c.piezas === 1 ? "pieza" : "piezas"}`} />
        <Tarjeta titulo="Módulos en reclamos" formula="Suma de los módulos de los reclamos (aparte de lo armado)" valor={String(c.modulosReclamo)} nota={`${c.reclamos} ${c.reclamos === 1 ? "reclamo" : "reclamos"}`} />
        <Tarjeta titulo="Otros (horas)" formula="Tiempo de los registros «Otro»" valor={c.minutosOtros ? formatoDuracion(c.minutosOtros) : "—"} />
      </section>

      <section aria-label="Módulos armados por día" className="flex flex-col gap-3 rounded-lg border p-4">
        <h2 className="text-sm font-semibold">Módulos armados por día y tipo</h2>
        <GraficoBarras barras={c.barras} series={SERIES} unidad="módulos" ariaLabel={`Módulos armados por día, ${formatoRango(datos.desde, datos.hasta)}`} />
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <Desglose titulo="Por tipo de armado" formula="Módulos armados de cada tipo (cantidad y porcentaje del período)" items={c.porTipo} />
        <section aria-label="Por pedido" className="flex flex-col gap-2 rounded-lg border p-4">
          <h3 className="text-sm font-semibold">Por pedido</h3>
          <div className="max-h-96 overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead className="text-right">Módulos</TableHead>
                  <TableHead className="text-right">Cajones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.pedidos.length === 0 && <TableRow><TableCell colSpan={3} className="py-6 text-center text-muted-foreground">Sin datos.</TableCell></TableRow>}
                {c.pedidos.map(([codigo, p]) => (
                  <TableRow key={codigo}>
                    <TableCell className="font-medium">{codigo}{!p.enApp && <span className="font-normal text-muted-foreground"> · no está cargado</span>}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.modulos}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.cajones}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>
      <p className="text-xs text-muted-foreground">
        El detalle de cada registro está en <Link href="/armado/registros" className="underline underline-offset-4">Registros de Armado</Link>.
      </p>
    </div>
  );
}
