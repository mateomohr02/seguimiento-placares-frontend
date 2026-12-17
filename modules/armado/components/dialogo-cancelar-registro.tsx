"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingDots } from "@/components/loading-dots";
import { enc, llamar } from "../lib/cliente";
import { resumenRegistro } from "../lib/formato";
import type { RegistroDTO } from "../types/armado.types";

const MOTIVOS = ["Se escaneó por error", "Cargado en otro día", "Datos mal cargados"];

/** Cancelar un registro de Armado (cualquier tipo): pide el motivo (3 a 300 letras) y queda registrado. */
export function DialogoCancelarRegistro({ registro, onClose, onHecho }: { registro: RegistroDTO | null; onClose: () => void; onHecho: (r: RegistroDTO) => void }) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    if (!registro) return;
    const m = motivo.trim();
    if (m.length < 3) return setError("Escribí el motivo (al menos 3 letras).");
    setEnviando(true);
    setError(null);
    const r = await llamar<RegistroDTO>(`registros/${enc(registro.id)}/cancelar`, "POST", { motivo: m });
    setEnviando(false);
    if (!r.ok) return setError(r.message);
    toast.success("Registro cancelado.");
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
    <Dialog open={registro !== null} onOpenChange={(o) => !o && cerrar()}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Cancelar registro</DialogTitle>
          <DialogDescription>{registro && `${resumenRegistro(registro)}. `}Deja de contar en el parte. Queda registrado quién lo canceló y por qué.</DialogDescription>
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
            {enviando ? <LoadingDots /> : "Cancelar el registro"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
