"use client";

import { useMemo, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { cn } from "cn";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaCorta } from "@/modules/planilla/lib/estaciones";
import { agrupar, CLAVES, ETIQUETA_CLAVE, type Clave } from "../lib/indicadores";
import type { IndicadorControl } from "../types/calidad.types";

// Tabla detallada y agrupable (diseño.md §23.7), plegada dentro del panel. Los filtros vienen del panel.
export function TablaDetallada({ controles, desde, hasta, filtros, incluirAccesorios }: { controles: IndicadorControl[]; desde: string; hasta: string; filtros: Partial<Record<Clave, Set<string>>>; incluirAccesorios: boolean }) {
  const [rango, setRango] = useState({ desde, hasta });
  const [claves, setClaves] = useState<Clave[]>(["catalogo", "terminacion"]);
  // Fechas ISO (AAAA-MM-DD): se comparan como texto.
  const enRango = useMemo(() => controles.filter((c) => c.fecha >= rango.desde && c.fecha <= rango.hasta), [controles, rango]);
  const tabla = useMemo(() => agrupar(enRango, { granularidad: "total", claves, filtros, incluirAccesorios }), [enRango, claves, filtros, incluirAccesorios]);
  const max = Math.max(1, ...tabla.filas.map((f) => f.cantidad));

  const alternarClave = (c: Clave) => setClaves((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  const mover = (i: number, d: -1 | 1) =>
    setClaves((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const n = [...prev];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });


  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-lg border p-4">
        <fieldset className="flex flex-wrap items-end gap-3">
          <legend className="mb-1.5 text-sm font-semibold">Fechas de la tabla</legend>
          <label className="flex flex-col gap-1 text-sm">
            Desde
            <input type="date" className="h-11 rounded-lg border bg-background px-3" min={desde} max={rango.hasta} value={rango.desde} onChange={(e) => e.target.value && setRango((r) => ({ ...r, desde: e.target.value }))} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Hasta
            <input type="date" className="h-11 rounded-lg border bg-background px-3" min={rango.desde} max={hasta} value={rango.hasta} onChange={(e) => e.target.value && setRango((r) => ({ ...r, hasta: e.target.value }))} />
          </label>
          <p className="pb-3 text-xs text-muted-foreground">Dentro del período de arriba ({fechaCorta(desde)} al {fechaCorta(hasta)}).</p>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-sm font-semibold">Agrupar por</h2>
          <div role="group" aria-label="Agrupar por" className="flex flex-wrap gap-2">
            {CLAVES.map((c) => {
              const on = claves.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => alternarClave(c)}
                  className={cn("h-11 rounded-full border px-5 text-sm font-medium", on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
                >
                  {ETIQUETA_CLAVE[c]}
                </button>
              );
            })}
          </div>
          {claves.length > 1 && (
            <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="Orden de las columnas">
              <li className="text-muted-foreground">Orden de las columnas:</li>
              {claves.map((c, i) => (
                <li key={c} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1">
                  <button type="button" aria-label={`Mover ${ETIQUETA_CLAVE[c]} a la izquierda`} disabled={i === 0} onClick={() => mover(i, -1)} className="inline-flex size-8 items-center justify-center rounded hover:bg-muted disabled:opacity-30">
                    <ArrowLeftIcon className="size-4" aria-hidden />
                  </button>
                  <span className="font-medium">{ETIQUETA_CLAVE[c]}</span>
                  <button type="button" aria-label={`Mover ${ETIQUETA_CLAVE[c]} a la derecha`} disabled={i === claves.length - 1} onClick={() => mover(i, 1)} className="inline-flex size-8 items-center justify-center rounded hover:bg-muted disabled:opacity-30">
                    <ArrowRightIcon className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

      </div>

      <section aria-label="Módulos controlados" className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {claves.map((c) => (
                <TableHead key={c}>{ETIQUETA_CLAVE[c]}</TableHead>
              ))}
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="w-1/4" aria-hidden />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tabla.filas.length === 0 && (
              <TableRow>
                <TableCell colSpan={claves.length + 2} className="py-8 text-center text-muted-foreground">
                  No hay módulos controlados con esos filtros entre esas fechas.
                </TableCell>
              </TableRow>
            )}
            {tabla.filas.map((f, i) => (
              <TableRow key={i}>
                {f.valores.map((v, j) => (
                  <TableCell key={j}>{v}</TableCell>
                ))}
                <TableCell className="text-right font-medium tabular-nums">{f.cantidad}</TableCell>
                <TableCell aria-hidden>
                  <div className="h-3 rounded-sm" style={{ width: `${(f.cantidad / max) * 100}%`, minWidth: 4, background: "var(--chart-1)" }} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={claves.length} className="font-semibold">
                Total
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{tabla.total}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </section>

    </div>
  );
}
