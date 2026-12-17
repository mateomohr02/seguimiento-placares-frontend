"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ColumnFilter } from "@/components/column-filter";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatoHora, plural } from "@/modules/calidad/lib/formato";
import { fechaCorta } from "@/modules/planilla/lib/estaciones";
import { ETIQUETA_TIPO_ARMADO, ETIQUETA_TIPO_REGISTRO, formatoDuracion } from "../lib/formato";
import type { RegistroDTO } from "../types/armado.types";

/** Fila de GET /registros. A CONFIRMAR con el backend: `fecha` (la del parte) y `estacion` no figuran en el contrato; si faltan, se usa el día de creación y «—». */
export type RegistroListado = RegistroDTO & { fecha?: string; estacion?: { id: string; nombre: string } };

type Col = "fecha" | "estacion" | "tipo" | "quien" | "estado";
const ETIQUETA: Record<Col, string> = { fecha: "Fecha", estacion: "Estación", tipo: "Tipo", quien: "Quién", estado: "Estado" };
const COLS = Object.keys(ETIQUETA) as Col[];

const diaDe = (r: RegistroListado) => r.fecha ?? new Date(r.creado_en).toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });
const estadoDe = (r: RegistroListado) => (r.cancelado_en ? "Cancelado" : "Vigente");
const valor = (r: RegistroListado, c: Col) => (c === "fecha" ? fechaCorta(diaDe(r)) : c === "estacion" ? (r.estacion?.nombre ?? "—") : c === "tipo" ? ETIQUETA_TIPO_REGISTRO[r.tipo] : c === "quien" ? r.creado_por : estadoDe(r));
const DIA = new Intl.DateTimeFormat("es-AR", { weekday: "long", timeZone: "UTC" });

function detalle(r: RegistroListado): string {
  if (r.tipo === "NORMAL") return `${r.descripcion ?? ""}${r.tipo_armado ? ` · ${ETIQUETA_TIPO_ARMADO[r.tipo_armado]}` : ""}${r.cajones ? ` · ${r.cajones} cajones` : ""}`;
  if (r.tipo === "REPROCESO") return r.piezas.map((p) => `${p.cantidad} × ${p.descripcion ?? p.articulo}`).join("; ");
  if (r.tipo === "RECLAMO") return r.modulos.map((m) => `${m.cantidad} ${ETIQUETA_TIPO_ARMADO[m.tipo_armado]}`).join("; ");
  const min = r.hora_inicio && r.hora_fin ? Math.round((new Date(r.hora_fin).getTime() - new Date(r.hora_inicio).getTime()) / 60000) : 0;
  return `${r.hora_inicio ? formatoHora(r.hora_inicio) : "—"} a ${r.hora_fin ? formatoHora(r.hora_fin) : "—"} (${formatoDuracion(min)}) · ${r.observaciones ?? ""}`;
}

// Registros de Armado por día (diseño.md §24.8): una fila por registro de cualquier tipo, agrupadas por fecha, con filtros por columna.
export function RegistrosArmado({ registros }: { registros: RegistroListado[] }) {
  const [filtros, setFiltros] = useState<Partial<Record<Col, Set<string> | null>>>({});
  const opciones = useMemo(() => Object.fromEntries(COLS.map((c) => [c, [...new Set(registros.map((r) => valor(r, c)))].sort()])) as Record<Col, string[]>, [registros]);
  const visibles = useMemo(() => registros.filter((r) => COLS.every((c) => !filtros[c] || filtros[c]!.has(valor(r, c)))), [registros, filtros]);
  const dias = useMemo(() => {
    const m = new Map<string, RegistroListado[]>();
    for (const r of visibles) m.set(diaDe(r), [...(m.get(diaDe(r)) ?? []), r]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [visibles]);
  const armados = (rs: RegistroListado[]) => rs.filter((r) => r.tipo === "NORMAL" && !r.cancelado_en && r.tipo_armado !== "OTRO").length;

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
        <span className="text-muted-foreground">{plural(visibles.length, "registro", "registros")} · {plural(armados(visibles), "módulo armado", "módulos armados")}</span>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hora</TableHead>
              <TableHead>Estación</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Pedido / reclamo</TableHead>
              <TableHead>Detalle</TableHead>
              <TableHead>Quién</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dias.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No hay registros con esos filtros en este período.</TableCell>
              </TableRow>
            )}
            {dias.map(([fecha, rs]) => (
              <Fragment key={fecha}>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableCell colSpan={7} className="py-2 font-semibold">
                    <span className="capitalize">{DIA.format(new Date(`${fecha}T00:00:00Z`))}</span> {fechaCorta(fecha)}
                    <span className="font-normal text-muted-foreground"> · {plural(armados(rs), "módulo armado", "módulos armados")} · {plural(rs.length, "registro", "registros")}</span>
                  </TableCell>
                </TableRow>
                {rs.map((r) => (
                  <TableRow key={r.id} className={r.cancelado_en ? "text-muted-foreground" : undefined}>
                    <TableCell className="tabular-nums">{formatoHora(r.creado_en)}</TableCell>
                    <TableCell>{r.estacion?.nombre ?? "—"}</TableCell>
                    <TableCell><Badge variant={r.tipo === "NORMAL" ? "default" : "secondary"}>{ETIQUETA_TIPO_REGISTRO[r.tipo]}</Badge></TableCell>
                    <TableCell className="font-medium">
                      {r.tipo === "RECLAMO" ? r.codigo_reclamo : r.tipo === "OTRO" ? "—" : r.en_app && r.pedido_id ? (
                        <Link href={`/pedidos/${r.pedido_id}`} className="underline underline-offset-4 hover:text-primary">{r.pedido_codigo}</Link>
                      ) : r.pedido_codigo}
                      {r.id_escena !== null && r.tipo !== "RECLAMO" && <span className="font-normal text-muted-foreground"> · Módulo {r.id_escena}</span>}
                      {!r.en_app && r.tipo !== "RECLAMO" && r.tipo !== "OTRO" && <Badge variant="destructive" className="ml-2">No está cargado</Badge>}
                    </TableCell>
                    <TableCell className="max-w-80 whitespace-normal">{detalle(r)}</TableCell>
                    <TableCell>{r.creado_por}</TableCell>
                    <TableCell className="whitespace-normal">
                      <Badge variant={r.cancelado_en ? "outline" : "default"}>{estadoDe(r)}</Badge>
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
