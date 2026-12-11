"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ColumnFilter } from "@/components/column-filter";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaCorta } from "@/modules/planilla/lib/estaciones";
import { clasificacionTexto, formatoHora, plural } from "../lib/formato";
import type { RegistroCalidad } from "../types/calidad.types";

type Col = "fecha" | "estacion" | "pedido" | "quien" | "estado";
const ETIQUETA: Record<Col, string> = { fecha: "Fecha", estacion: "Estación", pedido: "Pedido", quien: "Quién", estado: "Estado" };
const COLS = Object.keys(ETIQUETA) as Col[];

const estadoDe = (r: RegistroCalidad) => (r.cancelado_en ? "Cancelado" : r.es_accesorio ? "Accesorio" : "Módulo controlado");
const valor = (r: RegistroCalidad, c: Col) =>
  c === "fecha" ? fechaCorta(r.fecha) : c === "estacion" ? r.estacion.nombre : c === "pedido" ? r.pedido_codigo : c === "quien" ? r.controlado_por : estadoDe(r);
const DIA = new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" });

// Registros de Calidad por día (diseño.md §23.17): una fila por marca, agrupadas por fecha (la más reciente arriba), con filtros por columna.
export function RegistrosCalidad({ registros }: { registros: RegistroCalidad[] }) {
  const [filtros, setFiltros] = useState<Partial<Record<Col, Set<string> | null>>>({});
  const opciones = useMemo(() => Object.fromEntries(COLS.map((c) => [c, [...new Set(registros.map((r) => valor(r, c)))].sort()])) as Record<Col, string[]>, [registros]);
  const visibles = useMemo(() => registros.filter((r) => COLS.every((c) => !filtros[c] || filtros[c]!.has(valor(r, c)))), [registros, filtros]);
  const dias = useMemo(() => {
    const m = new Map<string, RegistroCalidad[]>();
    for (const r of visibles) m.set(r.fecha, [...(m.get(r.fecha) ?? []), r]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [visibles]);
  const modulos = (rs: RegistroCalidad[]) => rs.filter((r) => !r.cancelado_en && !r.es_accesorio).length;

  return (
    <section aria-label="Registros" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="font-semibold">Filtrar</span>
        {COLS.map((c) => (
          <span key={c} className="inline-flex items-center gap-1">
            {ETIQUETA[c]}
            <ColumnFilter label={ETIQUETA[c]} options={opciones[c]} selected={filtros[c] ?? null} onChange={(s) => setFiltros((p) => ({ ...p, [c]: s }))} />
          </span>
        ))}
        <span className="text-muted-foreground">
          {plural(visibles.length, "registro", "registros")} · {plural(modulos(visibles), "módulo controlado", "módulos controlados")}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hora</TableHead>
              <TableHead>Estación</TableHead>
              <TableHead>Pedido</TableHead>
              <TableHead>Módulo</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Clasificación</TableHead>
              <TableHead>Quién</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dias.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No hay registros con esos filtros en este período.
                </TableCell>
              </TableRow>
            )}
            {dias.map(([fecha, rs]) => (
              <Fragment key={fecha}>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableCell colSpan={8} className="py-2 font-semibold">
                    <span className="capitalize">{DIA.format(new Date(`${fecha}T00:00:00Z`))}</span> {fechaCorta(fecha)}
                    <span className="font-normal text-muted-foreground"> · {plural(modulos(rs), "módulo controlado", "módulos controlados")} · {plural(new Set(rs.map((r) => r.pedido_codigo)).size, "pedido", "pedidos")}</span>
                  </TableCell>
                </TableRow>
                {rs.map((r) => (
                  <TableRow key={r.id} className={r.cancelado_en ? "text-muted-foreground" : undefined}>
                    <TableCell className="tabular-nums">{formatoHora(r.controlado_en)}</TableCell>
                    <TableCell>{r.estacion.nombre}</TableCell>
                    <TableCell className="font-medium">
                      {r.en_app && r.pedido_id ? (
                        <Link href={`/pedidos/${r.pedido_id}`} className="underline underline-offset-4 hover:text-primary">
                          {r.pedido_codigo}
                        </Link>
                      ) : (
                        r.pedido_codigo
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{r.id_escena}</TableCell>
                    <TableCell className="max-w-64 whitespace-normal">{r.descripcion}</TableCell>
                    <TableCell className="max-w-48 text-xs whitespace-normal">{clasificacionTexto(r)}</TableCell>
                    <TableCell>{r.controlado_por}</TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={r.cancelado_en ? "outline" : r.es_accesorio ? "secondary" : "default"}>{estadoDe(r)}</Badge>
                        {!r.en_app && <Badge variant="destructive">No está cargado</Badge>}
                      </div>
                      {r.cancelado_en && <p className="mt-1 text-xs">{r.motivo_cancelacion} ({r.cancelado_por})</p>}
                    </TableCell>
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
