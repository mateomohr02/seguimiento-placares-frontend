"use client";

import { useState } from "react";
import { CalendarClockIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { extenderTokenAction } from "../actions/token-api.actions";
import type { TokenApi } from "../types/token-api.types";

const DIA_MS = 86_400_000;

/** yyyy-mm-dd en hora local. */
function aISODia(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const verFecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { dateStyle: "short" });

// Cambia la fecha de vencimiento (más larga o más corta). Límites del backend: desde dentro de 1 hora hasta 365 días.
// El token vence a las 23:59 del día elegido; por eso se ofrece desde mañana hasta dentro de 364 días.
export function TokenExtenderDialog({ token }: { token: TokenApi }) {
  // Límites y propuesta (60 días más desde el vencimiento actual, o desde hoy si ya venció): se calculan al montar.
  const [{ min, max, propuesta }] = useState(() => {
    const ahora = Date.now();
    const minimo = aISODia(new Date(ahora + DIA_MS));
    const maximo = aISODia(new Date(ahora + 364 * DIA_MS));
    const sugerida = aISODia(new Date(Math.max(new Date(token.vence_en).getTime(), ahora) + 60 * DIA_MS));
    return { min: minimo, max: maximo, propuesta: sugerida > maximo ? maximo : sugerida };
  });
  const [fecha, setFecha] = useState(propuesta);
  const valido = fecha !== "" && fecha >= min && fecha <= max;

  return (
    <ConfirmActionButton
      variant="outline"
      className="h-11 px-3"
      label={
        <>
          <CalendarClockIcon /> Extender
        </>
      }
      title="Cambiar el vencimiento"
      description={
        <>
          Token «{token.nombre}» de {token.usuario.nombre_completo}. Hoy vence el {verFecha(token.vence_en)}.
          <label className="mt-3 flex flex-col gap-1 text-sm text-foreground">
            <span className="font-medium">Nueva fecha de vencimiento</span>
            <Input type="date" min={min} max={max} value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-11 w-48" />
            <span className="text-xs text-muted-foreground">Desde mañana hasta dentro de 364 días. Vence a las 23:59 de ese día.</span>
          </label>
        </>
      }
      confirmLabel="Cambiar vencimiento"
      successMessage="Vencimiento actualizado."
      errorTitle="No se pudo cambiar el vencimiento"
      run={async () => {
        if (!valido) return { success: false, message: "Elegí una fecha desde mañana hasta dentro de 364 días." };
        return extenderTokenAction(token.id, new Date(`${fecha}T23:59:00`).toISOString());
      }}
    />
  );
}
