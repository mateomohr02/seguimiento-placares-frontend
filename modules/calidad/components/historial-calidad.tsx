"use client";

import { useState } from "react";
import Link from "next/link";
import { HistoryIcon } from "lucide-react";
import { ENLACE_ENCABEZADO } from "@/components/encabezado-planilla";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatoHora } from "../lib/formato";
import type { ControlDTO } from "../types/calidad.types";

// Botón y panel con lo que marcó el usuario en las últimas 24 h, leído del servidor (diseño.md §23.20).
export function HistorialCalidad({ items }: { items: ControlDTO[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={ENLACE_ENCABEZADO}>
        <HistoryIcon className="size-4" aria-hidden /> Historial 24 h ({items.length})
      </button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Escaneado en las últimas 24 h</DialogTitle>
            <DialogDescription>Los módulos que marcaste vos, en cualquier equipo; lo más reciente arriba. El registro completo está en Registros.</DialogDescription>
          </DialogHeader>
          {items.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No marcaste ningún módulo en las últimas 24 horas.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {items.map((i) => (
                <li key={i.id} className="flex items-start gap-3 py-2.5">
                  <span className="w-12 shrink-0 text-sm tabular-nums text-muted-foreground">{formatoHora(i.controlado_en)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">
                      {i.pedido_id ? (
                        <Link href={`/pedidos/${i.pedido_id}`} className="underline underline-offset-4 hover:text-primary">
                          {i.pedido_codigo}
                        </Link>
                      ) : (
                        i.pedido_codigo
                      )}{" "}
                      · Módulo {i.id_escena}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">{i.descripcion}</span>
                  </span>
                  <Badge variant={i.cancelado_en ? "outline" : "default"}>
                    {i.cancelado_en ? "Cancelado" : "Controlado"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
