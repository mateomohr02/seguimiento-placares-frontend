"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingDots } from "@/components/loading-dots";
import { enc, llamar } from "../lib/cliente";
import { clasificacionTexto, formatoHora } from "../lib/formato";
import type { AvanceDTO, ControlDTO, PedidoTerminadoDTO } from "../types/calidad.types";
import { AvancePedido } from "./avance-pedido";

const MOTIVOS = ["No coincide con la partida", "Se marcó por error"];

/** Cancelar la marca de un módulo: pide el motivo (3 a 300 letras) y queda registrado. */
export function DialogoCancelar({ control, onClose, onHecho }: { control: ControlDTO | null; onClose: () => void; onHecho: (c: ControlDTO) => void }) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    if (!control) return;
    const m = motivo.trim();
    if (m.length < 3) return setError("Escribí el motivo (al menos 3 letras).");
    setEnviando(true);
    setError(null);
    const r = await llamar<ControlDTO>(`controles/${enc(control.id)}/cancelar`, "POST", { motivo: m });
    setEnviando(false);
    if (!r.ok) return setError(r.message);
    toast.success(`Marca cancelada: módulo ${control.id_escena}.`);
    setMotivo("");
    onHecho(r.data);
  }

  function cerrar() {
    if (enviando) return;
    setMotivo("");
    setError(null);
    onClose();
  }

  return (
    <Dialog open={control !== null} onOpenChange={(o) => !o && cerrar()}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Cancelar marca</DialogTitle>
          <DialogDescription>
            {control && `Pedido ${control.pedido_codigo} · Módulo ${control.id_escena}. `}El módulo vuelve a quedar sin controlar. Queda registrado quién lo canceló y por qué.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => (
            <button key={m} type="button" onClick={() => setMotivo(m)} className="min-h-11 rounded-full border px-4 text-sm hover:bg-muted">
              {m}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Motivo</span>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            rows={3}
            className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" className="h-12 px-5 text-base" onClick={cerrar} disabled={enviando}>
            Volver
          </Button>
          <Button type="button" variant="destructive" className="h-12 px-5 text-base" onClick={() => void confirmar()} disabled={enviando}>
            {enviando ? <LoadingDots /> : "Cancelar la marca"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Revisión final de un pedido que la app propone terminar: lo controlado y lo pendiente (accesorios). El foco inicial
 * queda en «Ahora no» para que un escaneo (que termina con Enter) nunca confirme sin querer.
 */
export function DialogoRevisionFinal({
  avance,
  estacionId,
  fecha,
  onClose,
  onConfirmado,
}: {
  avance: AvanceDTO | null;
  estacionId: string;
  fecha: string;
  onClose: () => void;
  onConfirmado: (t: PedidoTerminadoDTO) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ahoraNo = useRef<HTMLButtonElement>(null);

  async function confirmar() {
    if (!avance) return;
    setEnviando(true);
    setError(null);
    const r = await llamar<PedidoTerminadoDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/pedidos-terminados`, "POST", {
      pedido_codigo: avance.pedido_codigo,
      cliente: avance.cliente ?? undefined,
    });
    setEnviando(false);
    if (!r.ok) return setError(r.message);
    toast.success(`Pedido ${avance.pedido_codigo} confirmado como terminado.`);
    onConfirmado(r.data);
  }

  const cerrar = () => {
    if (enviando) return;
    setError(null);
    onClose();
  };

  return (
    <Dialog open={avance !== null} onOpenChange={(o) => !o && cerrar()}>
      <DialogContent showCloseButton={false} initialFocus={ahoraNo} className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg">¿El pedido {avance?.pedido_codigo} está terminado?</DialogTitle>
          <DialogDescription>
            {avance?.cliente && `${avance.cliente}. `}Todos los módulos están controlados; solo pueden faltar accesorios. Revisá y confirmá.
          </DialogDescription>
        </DialogHeader>
        {avance && (
          <div className="flex flex-col gap-3">
            <AvancePedido avance={avance} />
            <details className="rounded-lg border px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium">Controlados ({avance.controles.length})</summary>
              <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
                {avance.controles.map((c) => (
                  <li key={c.id} className="flex gap-2">
                    <span className="w-12 shrink-0 font-medium tabular-nums">{c.id_escena}</span>
                    <span className="min-w-0 flex-1 truncate">{c.descripcion}</span>
                    <span className="shrink-0 text-xs text-muted-foreground" title={clasificacionTexto(c)}>
                      {formatoHora(c.controlado_en)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button ref={ahoraNo} type="button" variant="outline" className="h-12 px-5 text-base" onClick={cerrar} disabled={enviando}>
            Ahora no
          </Button>
          <Button type="button" className="h-12 px-5 text-base" onClick={() => void confirmar()} disabled={enviando}>
            {enviando ? <LoadingDots /> : "Confirmar pedido terminado"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
