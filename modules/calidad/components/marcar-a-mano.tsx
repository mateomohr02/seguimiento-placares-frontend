"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LoadingDots } from "@/components/loading-dots";
import { enc, llamar } from "../lib/cliente";
import type { AvanceDTO, EscaneoDTO, PedidoBuscado } from "../types/calidad.types";
import { BuscadorPedido } from "./buscador-pedido";

// Para etiquetas ilegibles: se busca el pedido y se marca a mano un módulo pendiente (origen MANUAL).
export function MarcarAMano({ estacionId, fecha, onControlado }: { estacionId: string; fecha: string; onControlado: (e: EscaneoDTO) => void }) {
  const [pedido, setPedido] = useState<PedidoBuscado | null>(null);
  const [avance, setAvance] = useState<AvanceDTO | null>(null);
  const [cargando, setCargando] = useState(false);
  const [marcando, setMarcando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function elegir(p: PedidoBuscado) {
    setPedido(p);
    setAvance(null);
    setError(null);
    setCargando(true);
    const r = await llamar<AvanceDTO>(`pedidos/${enc(p.pedido_codigo)}/avance`);
    setCargando(false);
    if (!r.ok) return setError(r.message);
    setAvance(r.data);
  }

  async function marcar(moduloId: string) {
    setMarcando(moduloId);
    const r = await llamar<EscaneoDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/controlar-modulo`, "POST", { modulo_id: moduloId });
    setMarcando(null);
    if (!r.ok) return toast.error(r.message);
    toast.success(`Módulo ${r.data.control.id_escena} controlado.`);
    onControlado(r.data);
    if (r.data.avance) setAvance(r.data.avance);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Usalo solo cuando la etiqueta no se puede leer. Buscá el pedido y marcá el módulo.</p>
      <BuscadorPedido onElegir={(p) => void elegir(p)} accion="Ver módulos" />
      {cargando && <LoadingDots />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {pedido && avance && (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <p className="font-medium">
            Pedido{" "}
            {pedido.pedido_id ? (
              <Link href={`/pedidos/${pedido.pedido_id}`} className="underline underline-offset-4 hover:text-primary" title="Ver el detalle del pedido">
                {pedido.pedido_codigo}
              </Link>
            ) : (
              pedido.pedido_codigo
            )}
            : {avance.modulos.controlados} de {avance.modulos.total} módulos controlados
          </p>
          {avance.pendientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No quedan módulos pendientes.</p>
          ) : (
            <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {avance.pendientes.map((m) => (
                <li key={m.modulo_id} className="flex items-center gap-3 rounded-lg border px-3 py-1.5">
                  <span className="w-12 shrink-0 font-medium tabular-nums">{m.id_escena}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {m.descripcion}
                    {m.es_accesorio && <span className="text-muted-foreground"> (accesorio)</span>}
                  </span>
                  <Button type="button" className="h-11 px-4 text-base" disabled={marcando !== null} onClick={() => void marcar(m.modulo_id)}>
                    {marcando === m.modulo_id ? <LoadingDots /> : "Marcar"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
