"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HistoryIcon } from "lucide-react";
import { ENLACE_ENCABEZADO } from "@/components/encabezado-planilla";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatoHora } from "@/modules/calidad/lib/formato";
import { llamar } from "../lib/cliente";
import { ETIQUETA_TIPO_REGISTRO, resumenRegistro } from "../lib/formato";
import type { RegistroDTO } from "../types/armado.types";

/** Lo que cargó este usuario en Armado en las últimas 24 h, leído del servidor (mismo período que Calidad, diseño.md §24.6). */
export function useHistorialArmado() {
  const [items, setItems] = useState<RegistroDTO[]>([]);
  const recargar = useCallback(async () => {
    const r = await llamar<RegistroDTO[]>("mis-registros");
    if (r.ok) setItems(r.data); // si falla, queda lo último cargado
  }, []);
  useEffect(() => {
    let vigente = true;
    void llamar<RegistroDTO[]>("mis-registros").then((r) => {
      if (vigente && r.ok) setItems(r.data);
    });
    return () => {
      vigente = false;
    };
  }, []);
  return { items, recargar };
}

function etiqueta(r: RegistroDTO): string {
  if (r.cancelado_en) return "Cancelado";
  if (r.tipo === "NORMAL") return r.tipo_armado === "OTRO" ? "No se arma" : "Armado";
  return ETIQUETA_TIPO_REGISTRO[r.tipo];
}

export function HistorialArmado({ items }: { items: RegistroDTO[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={ENLACE_ENCABEZADO}>
        <HistoryIcon className="size-4" aria-hidden /> Historial 24 h ({items.length})
      </button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Cargado en las últimas 24 h</DialogTitle>
            <DialogDescription>Los módulos que escaneaste vos y los demás registros, en cualquier equipo; lo más reciente arriba.</DialogDescription>
          </DialogHeader>
          {items.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No cargaste nada en las últimas 24 horas.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {items.map((i) => (
                <li key={i.id} className="flex items-start gap-3 py-2.5">
                  <span className="w-12 shrink-0 text-sm tabular-nums text-muted-foreground">{formatoHora(i.creado_en)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">
                      {i.pedido_id && i.en_app ? (
                        <Link href={`/pedidos/${i.pedido_id}`} className="underline underline-offset-4 hover:text-primary">
                          {resumenRegistro(i)}
                        </Link>
                      ) : (
                        resumenRegistro(i)
                      )}
                    </span>
                    {(i.descripcion ?? i.observaciones) && <span className="block truncate text-sm text-muted-foreground">{i.descripcion ?? i.observaciones}</span>}
                  </span>
                  <Badge variant={i.cancelado_en ? "outline" : i.tipo === "NORMAL" ? "default" : "secondary"}>{etiqueta(i)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
