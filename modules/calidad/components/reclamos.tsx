"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { codigoDeReclamo, digitosDeReclamo, esReclamoValido } from "@/modules/planilla/lib/tipos-registro";
import { enc, llamar } from "../lib/cliente";
import { formatoHora } from "../lib/formato";
import type { ReclamoDTO } from "../types/calidad.types";

interface Valores {
  digitos: string;
  pedido_original: string;
  modulos: string;
  observaciones: string;
}
const VACIO: Valores = { digitos: "", pedido_original: "", modulos: "", observaciones: "" };

function FormReclamo({ reclamo, estacionId, fecha, onClose, onCambio }: { reclamo: ReclamoDTO | "nuevo" | null; estacionId: string; fecha: string; onClose: () => void; onCambio: () => void }) {
  const edita = reclamo !== null && reclamo !== "nuevo";
  const [v, setV] = useState<Valores>(() =>
    edita ? { digitos: digitosDeReclamo(reclamo.codigo), pedido_original: reclamo.pedido_original ?? "", modulos: String(reclamo.modulos), observaciones: reclamo.observaciones ?? "" } : VACIO,
  );
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const codigo = codigoDeReclamo(v.digitos);
    if (!esReclamoValido(codigo)) return setError("Falta el número del reclamo (HT- y solo números).");
    const modulos = Number(v.modulos);
    if (!Number.isInteger(modulos) || modulos < 0 || modulos > 1000) return setError("La cantidad de módulos tiene que ser un número entero entre 0 y 1000.");
    setError(null);
    setEnviando(true);
    const body = { codigo, pedido_original: v.pedido_original.trim() || undefined, modulos, observaciones: v.observaciones.trim() || undefined };
    const r = edita ? await llamar<ReclamoDTO>(`reclamos/${enc(reclamo.id)}`, "PUT", body) : await llamar<ReclamoDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/reclamos`, "POST", body);
    setEnviando(false);
    if (!r.ok) return setError(r.message);
    toast.success(edita ? "Reclamo guardado." : `Reclamo ${codigo} cargado.`);
    onCambio();
    onClose();
  }

  return (
    <form onSubmit={(e) => void guardar(e)} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-lg">{edita ? `Editar reclamo ${reclamo.codigo}` : "Cargar reclamo"}</DialogTitle>
        <DialogDescription>Los reclamos no tienen etiqueta: se cargan a mano.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Código del reclamo</span>
          <span className="flex items-center gap-1.5">
            <span className="text-base font-medium">HT-</span>
            <Input value={v.digitos} onChange={(e) => setV((p) => ({ ...p, digitos: digitosDeReclamo(e.target.value) }))} inputMode="numeric" placeholder="1234" className="h-12 text-base" autoComplete="off" required />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Cantidad de módulos</span>
          <Input value={v.modulos} onChange={(e) => setV((p) => ({ ...p, modulos: e.target.value.replace(/\D/g, "").slice(0, 4) }))} inputMode="numeric" className="h-12 text-base" autoComplete="off" required />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">Pedido original (opcional)</span>
          <Input value={v.pedido_original} onChange={(e) => setV((p) => ({ ...p, pedido_original: e.target.value }))} maxLength={40} className="h-12 text-base" autoComplete="off" />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">Observaciones (opcional)</span>
          <textarea
            value={v.observaciones}
            onChange={(e) => setV((p) => ({ ...p, observaciones: e.target.value }))}
            maxLength={500}
            rows={3}
            className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="h-12 px-5 text-base" onClick={onClose} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" className="h-12 px-5 text-base" disabled={enviando}>
          {enviando ? <LoadingDots /> : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// Reclamos del día (HT-<número>): alta, edición y borrado.
export function Reclamos({ reclamos, estacionId, fecha, onCambio, soloLectura = false }: { reclamos: ReclamoDTO[]; estacionId: string; fecha: string; onCambio: () => void; soloLectura?: boolean }) {
  const [abierto, setAbierto] = useState<ReclamoDTO | "nuevo" | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {reclamos.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay reclamos cargados en este día.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {reclamos.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <span className="min-w-0">
                <span className="font-medium">{r.codigo}</span>
                <span className="text-sm text-muted-foreground">
                  {" "}
                  · {r.modulos} {r.modulos === 1 ? "módulo" : "módulos"}
                  {r.pedido_original && ` · pedido original ${r.pedido_original}`} · {formatoHora(r.creado_en)} · {r.creado_por}
                </span>
                {r.observaciones && <span className="block truncate text-sm">{r.observaciones}</span>}
              </span>
              {!soloLectura && (
              <span className="flex shrink-0 gap-2">
                <Button type="button" variant="outline" className="h-11 px-4 text-base" onClick={() => setAbierto(r)}>
                  <PencilIcon aria-hidden /> Editar
                </Button>
                <ConfirmActionButton
                  label="Borrar"
                  title={`Borrar reclamo ${r.codigo}`}
                  description="El reclamo deja de figurar en el Parte Diario."
                  successMessage="Reclamo borrado."
                  errorTitle="No se pudo borrar"
                  confirmLabel="Borrar"
                  variant="destructive"
                  className="h-11 px-4 text-base"
                  run={async () => {
                    const res = await llamar(`reclamos/${enc(r.id)}`, "DELETE");
                    if (!res.ok) return { success: false, message: res.message };
                    onCambio();
                    return { success: true };
                  }}
                />
              </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!soloLectura && (
        <div>
          <Button type="button" className="h-12 px-5 text-base" onClick={() => setAbierto("nuevo")}>
            <PlusIcon aria-hidden /> Cargar reclamo
          </Button>
        </div>
      )}
      <Dialog open={abierto !== null} onOpenChange={(o) => !o && setAbierto(null)}>
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          {abierto !== null && <FormReclamo key={abierto === "nuevo" ? "nuevo" : abierto.id} reclamo={abierto} estacionId={estacionId} fecha={fecha} onClose={() => setAbierto(null)} onCambio={onCambio} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
