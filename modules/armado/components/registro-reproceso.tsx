"use client";

import { useState } from "react";
import { ArrowLeftIcon, MinusIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { formatoMedida } from "@/lib/numeros";
import { enc, llamar } from "../lib/cliente";
import type { ArmadoModuloDTO, PiezaDespieceDTO, RegistroDTO } from "../types/armado.types";
import { EntradaCodigo } from "./entrada-codigo";

interface Identificado {
  codigo: string;
  modulo: ArmadoModuloDTO;
  piezas: PiezaDespieceDTO[];
}

// Reproceso (diseño.md §24.1): se escanea la etiqueta, se eligen del despiece las piezas defectuosas y su cantidad. No suma a los armados.
export function RegistroReproceso({ estacionId, fecha, onGuardado }: { estacionId: string; fecha: string; onGuardado: (r: RegistroDTO) => void }) {
  const [ident, setIdent] = useState<Identificado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [elegidas, setElegidas] = useState<Record<string, number>>({});
  const [observaciones, setObservaciones] = useState("");

  async function identificar(codigo: string) {
    setOcupado(true);
    setError(null);
    const r = await llamar<{ modulo: ArmadoModuloDTO; piezas: PiezaDespieceDTO[] }>(`partes/${enc(estacionId)}/${enc(fecha)}/reproceso/identificar`, "POST", { codigo });
    setOcupado(false);
    if (!r.ok) {
      setError(r.status === 422 ? "No se pudo leer el código. Escaneá de nuevo o escribí el pedido y el ID del módulo." : r.status === 404 ? "No se encontró ese módulo en la app: el reproceso necesita un módulo cargado." : r.message);
      return;
    }
    setIdent({ codigo, ...r.data });
    setElegidas({});
  }

  const cambiar = (id: string, cantidad: number, max: number) => setElegidas((p) => ({ ...p, [id]: Math.max(0, Math.min(max, cantidad)) }));
  const marcadas = Object.entries(elegidas).filter(([, c]) => c > 0);

  if (!ident) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
        <EntradaCodigo onCodigo={identificar} ocupado={ocupado} />
        {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      </div>
    );
  }

  const m = ident.modulo;
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Reproceso: {m.pedido_codigo} · Módulo {m.id_escena}</h2>
          <p className="text-base text-muted-foreground">{m.descripcion}</p>
          <p className="mt-1 text-sm font-medium">Tocá las piezas defectuosas y elegí cuántas.</p>
        </div>
        <Button type="button" variant="outline" className="h-12 shrink-0 px-5 text-base" onClick={() => setIdent(null)}>
          <ArrowLeftIcon aria-hidden /> Volver a escanear
        </Button>
      </div>
      {ident.piezas.length === 0 && <p className="text-sm text-muted-foreground">El módulo no tiene piezas en el despiece.</p>}
      <ul className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-1">
        {ident.piezas.map((p) => {
          const n = elegidas[p.despiece_tipo_id] ?? 0;
          return (
            <li key={p.despiece_tipo_id} className={cn("flex items-center gap-3 rounded-lg border px-3 py-2", n > 0 && "border-primary bg-primary/10")}>
              <button type="button" aria-pressed={n > 0} onClick={() => cambiar(p.despiece_tipo_id, n > 0 ? 0 : 1, p.unidades)} className="flex min-h-12 min-w-0 flex-1 flex-col items-start justify-center text-left">
                <span className="w-full truncate text-base font-medium">{p.descripcion ?? p.articulo}</span>
                <span className="text-xs text-muted-foreground">
                  {p.articulo} · {formatoMedida(p.medida1)} × {formatoMedida(p.medida2)} · {p.unidades} {p.unidades === 1 ? "unidad" : "unidades"}
                </span>
              </button>
              {n > 0 && (
                <span className="flex shrink-0 items-center gap-1">
                  <Button type="button" variant="outline" className="size-11" aria-label="Una menos" onClick={() => cambiar(p.despiece_tipo_id, n - 1, p.unidades)}>
                    <MinusIcon aria-hidden />
                  </Button>
                  <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{n}</span>
                  <Button type="button" variant="outline" className="size-11" aria-label="Una más" disabled={n >= p.unidades} onClick={() => cambiar(p.despiece_tipo_id, n + 1, p.unidades)}>
                    <PlusIcon aria-hidden />
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Observación (opcional)</span>
        <textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={500} rows={3} className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <ConfirmActionButton
          label={`Guardar reproceso (${marcadas.length} ${marcadas.length === 1 ? "pieza" : "piezas"})`}
          variant="default"
          className="h-12 px-5 text-base"
          disabled={marcadas.length === 0}
          title="¿Guardar el reproceso?"
          description={`Se registran ${marcadas.length} ${marcadas.length === 1 ? "pieza" : "piezas"} del módulo ${m.id_escena} del pedido ${m.pedido_codigo}.`}
          confirmLabel="Guardar"
          successMessage="Reproceso registrado."
          errorTitle="No se pudo guardar el reproceso"
          run={async () => {
            const r = await llamar<RegistroDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/reprocesos`, "POST", {
              codigo: ident.codigo,
              piezas: marcadas.map(([despiece_tipo_id, cantidad]) => ({ despiece_tipo_id, cantidad })),
              observaciones: observaciones.trim() || undefined,
            });
            if (!r.ok) return { success: false, message: r.message };
            setIdent(null);
            setObservaciones("");
            onGuardado(r.data);
            return { success: true };
          }}
        />
      </div>
    </div>
  );
}
