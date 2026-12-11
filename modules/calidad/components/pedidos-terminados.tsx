"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { enc, llamar } from "../lib/cliente";
import { formatoHora } from "../lib/formato";
import type { PedidoBuscado, PedidoTerminadoDTO } from "../types/calidad.types";
import { BuscadorPedido } from "./buscador-pedido";

// Pedidos confirmados como terminados en el día: se pueden anular y agregar a mano.
export function PedidosTerminados({ terminados, estacionId, fecha, onCambio, soloLectura = false }: { terminados: PedidoTerminadoDTO[]; estacionId: string; fecha: string; onCambio: () => void; soloLectura?: boolean }) {
  const vigentes = terminados.filter((t) => !t.anulado_en);

  async function agregar(p: PedidoBuscado) {
    const r = await llamar<PedidoTerminadoDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/pedidos-terminados`, "POST", { pedido_codigo: p.pedido_codigo, cliente: p.cliente ?? undefined });
    if (!r.ok) return toast.error(r.status === 409 ? "Ese pedido ya figura como terminado." : r.message);
    toast.success(`Pedido ${p.pedido_codigo} confirmado como terminado.`);
    onCambio();
  }

  return (
    <div className="flex flex-col gap-3">
      {vigentes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no se confirmó ningún pedido terminado en este día.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {vigentes.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <span className="min-w-0 truncate">
                {t.pedido_id ? (
                  <Link href={`/pedidos/${t.pedido_id}`} className="font-medium underline underline-offset-4 hover:text-primary" title="Ver el detalle del pedido">
                    {t.pedido_codigo}
                  </Link>
                ) : (
                  <span className="font-medium">{t.pedido_codigo}</span>
                )}
                {t.cliente && <span className="text-muted-foreground"> · {t.cliente}</span>}
                <span className="text-sm text-muted-foreground">
                  {" "}
                  · {formatoHora(t.confirmado_en)} · {t.confirmado_por}
                </span>
              </span>
              {!soloLectura && (
              <ConfirmActionButton
                label="Anular"
                title={`Anular pedido ${t.pedido_codigo}`}
                description="El pedido deja de figurar como terminado en Fin de línea. Se puede volver a confirmar."
                successMessage="Pedido anulado."
                errorTitle="No se pudo anular"
                confirmLabel="Anular"
                variant="destructive"
                className="h-11 px-4 text-base"
                run={async () => {
                  const r = await llamar<PedidoTerminadoDTO>(`pedidos-terminados/${enc(t.id)}/anular`, "POST");
                  if (!r.ok) return { success: false, message: r.message };
                  onCambio();
                  return { success: true };
                }}
              />
              )}
            </li>
          ))}
        </ul>
      )}
      {!soloLectura && (
        <div className="flex flex-col gap-2 border-t pt-3">
          <h3 className="text-sm font-medium">Agregar un pedido terminado a mano</h3>
          <BuscadorPedido onElegir={agregar} accion="Confirmar terminado" sinTerminados />
        </div>
      )}
    </div>
  );
}
