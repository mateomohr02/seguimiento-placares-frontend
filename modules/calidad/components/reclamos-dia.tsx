"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { enc, llamar } from "../lib/cliente";
import { FECHA_MINIMA_PARTE, fechaParteValida, plural } from "../lib/formato";
import type { ParteDTO } from "../types/calidad.types";
import { Reclamos } from "./reclamos";

// Pantalla de Reclamos de una estación y un día (diseño.md §23.11 punto 5). Usa los endpoints de reclamos del parte del día.
export function ReclamosDia({ inicial, estacionId, hoy, puedeElegirEstacion }: { inicial: ParteDTO; estacionId: string; hoy: string; puedeElegirEstacion: boolean }) {
  const router = useRouter();
  const fecha = inicial.fecha;
  const [parte, setParte] = useState(inicial);
  const puedeCargar = parte.puede_cargar_reclamos !== false;

  const refrescar = useCallback(async () => {
    const r = await llamar<ParteDTO>(`partes/${enc(estacionId)}/${enc(fecha)}`);
    if (r.ok) setParte(r.data);
  }, [estacionId, fecha]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Reclamos — {parte.estacion.nombre}</h1>
          <p className="text-sm text-muted-foreground">
            {plural(parte.reclamos.length, "reclamo", "reclamos")} el {fecha.split("-").reverse().join("/")}
            {fecha !== hoy && " (no es el día de hoy)"}.
          </p>
          <p className="flex flex-wrap gap-x-4 text-sm">
            <Link href={`/calidad/${enc(estacionId)}${fecha !== hoy ? `?fecha=${fecha}` : ""}`} className="underline underline-offset-4">Ver el Parte Diario</Link>
            {puedeElegirEstacion && <Link href="/calidad/reclamos?elegir=1" className="text-muted-foreground underline underline-offset-4">Cambiar de estación</Link>}
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Fecha</span>
          <Input
            type="date"
            value={fecha}
            min={FECHA_MINIMA_PARTE}
            max={hoy}
            onChange={(e) => fechaParteValida(e.target.value, hoy) && e.target.value !== fecha && router.push(`/calidad/reclamos/${enc(estacionId)}?fecha=${e.target.value}`)}
            className="h-12 w-44 text-base"
          />
        </label>
      </div>
      {!puedeCargar && (
        <p role="status" className="rounded-lg border bg-muted/50 px-4 py-2 text-sm">Estás viendo los reclamos en solo lectura: para cargar tenés que ser operario de una estación con «Reclamos».</p>
      )}
      <section className="rounded-xl border p-4">
        <Reclamos reclamos={parte.reclamos} estacionId={estacionId} fecha={fecha} onCambio={() => void refrescar()} soloLectura={!puedeCargar} />
      </section>
    </>
  );
}
