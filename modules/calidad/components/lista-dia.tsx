"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { enc, llamar } from "../lib/cliente";
import { clasificacionTexto, formatoHora } from "../lib/formato";
import type { ControlDTO } from "../types/calidad.types";

// Lista de lo controlado en el día (más reciente primero), con cancelar y pasar a accesorio/módulo.
export function ListaDia({ controles, onCancelar, onCambio, soloLectura = false }: { controles: ControlDTO[]; onCancelar: (c: ControlDTO) => void; onCambio: () => void; soloLectura?: boolean }) {
  const [filtro, setFiltro] = useState("");
  const [ocultarCancelados, setOcultarCancelados] = useState(false);
  const [cambiando, setCambiando] = useState<string | null>(null);

  const q = filtro.trim().toLowerCase();
  const visibles = controles.filter(
    (c) => (!ocultarCancelados || !c.cancelado_en) && (!q || `${c.pedido_codigo} ${c.id_escena} ${c.descripcion} ${c.cliente ?? ""}`.toLowerCase().includes(q)),
  );

  async function pasarA(c: ControlDTO) {
    setCambiando(c.id);
    const r = await llamar<ControlDTO>(`controles/${enc(c.id)}`, "PATCH", { es_accesorio: !c.es_accesorio });
    setCambiando(null);
    if (!r.ok) return toast.error(r.message);
    toast.success(`Módulo ${c.id_escena}: ahora es ${c.es_accesorio ? "módulo" : "accesorio"}.`);
    onCambio();
  }

  if (controles.length === 0) return <p className="text-sm text-muted-foreground">Todavía no se controló ningún módulo en este día.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar por pedido, módulo o descripción" aria-label="Filtrar la lista del día" className="h-11 max-w-sm" />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-primary" checked={ocultarCancelados} onChange={(e) => setOcultarCancelados(e.target.checked)} />
          Ocultar cancelados
        </label>
      </div>
      <div className="max-h-[32rem] overflow-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hora</TableHead>
              <TableHead>Pedido</TableHead>
              <TableHead>Módulo</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Clasificación</TableHead>
              <TableHead>Quién</TableHead>
              {!soloLectura && <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={soloLectura ? 6 : 7} className="py-6 text-center text-muted-foreground">
                  Nada coincide con el filtro.
                </TableCell>
              </TableRow>
            )}
            {visibles.map((c) => {
              const cancelado = c.cancelado_en !== null;
              return (
                <TableRow key={c.id} className={cancelado ? "text-muted-foreground" : undefined}>
                  <TableCell className="tabular-nums">{formatoHora(c.controlado_en)}</TableCell>
                  <TableCell className="font-medium">
                    {c.en_app && c.pedido_id ? (
                      <Link href={`/pedidos/${c.pedido_id}`} className="inline-flex min-h-10 items-center underline underline-offset-4 hover:text-primary" title="Ver el detalle del pedido">
                        {c.pedido_codigo}
                      </Link>
                    ) : (
                      c.pedido_codigo
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">{c.id_escena}</TableCell>
                  <TableCell className="max-w-56">
                    <div className={`truncate ${cancelado ? "line-through" : ""}`} title={c.descripcion}>
                      {c.descripcion}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {cancelado && <Badge variant="outline" title={`${c.cancelado_por}: ${c.motivo_cancelacion}`}>Cancelado: {c.motivo_cancelacion}</Badge>}
                      {!c.en_app && <Badge variant="destructive">No está cargado</Badge>}
                      {c.es_accesorio && <Badge variant="secondary">Accesorio</Badge>}
                      {c.origen === "MANUAL" && <Badge variant="outline">A mano</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-44 text-xs whitespace-normal">{clasificacionTexto(c)}</TableCell>
                  <TableCell>{c.controlado_por}</TableCell>
                  {!soloLectura && (
                  <TableCell className="text-right">
                    {!cancelado && (
                      // Botones apilados: así la columna entra en pantallas de 1366 px sin desplazar la tabla.
                      <div className="flex flex-col items-end gap-1.5">
                        {!c.en_app && (
                          <Button type="button" variant="outline" className="h-9 px-3" disabled={cambiando === c.id} onClick={() => void pasarA(c)}>
                            {c.es_accesorio ? "Pasar a módulo" : "Pasar a accesorio"}
                          </Button>
                        )}
                        <Button type="button" variant="outline" className="h-9 px-3" onClick={() => onCancelar(c)}>
                          Cancelar marca
                        </Button>
                      </div>
                    )}
                  </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
