"use client";

import { useState } from "react";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { Input } from "@/components/ui/input";
import { formatoHora } from "@/modules/calidad/lib/formato";
import { enc, llamar } from "../lib/cliente";
import { aIsoArgentina } from "../lib/formato";
import type { RegistroDTO } from "../types/armado.types";

// Registro «Otro» (diseño.md §24.1): hora de inicio, hora de fin y observación (3 a 500 letras). Con `registro` edita.
export function FormOtro({ estacionId, fecha, registro, onGuardado }: { estacionId: string; fecha: string; registro?: RegistroDTO; onGuardado: (r: RegistroDTO) => void }) {
  const [inicio, setInicio] = useState(registro?.hora_inicio ? formatoHora(registro.hora_inicio) : "");
  const [fin, setFin] = useState(registro?.hora_fin ? formatoHora(registro.hora_fin) : "");
  const [obs, setObs] = useState(registro?.observaciones ?? "");

  function problema(): string | null {
    if (!inicio || !fin) return "Completá la hora de inicio y la de fin.";
    if (fin <= inicio) return "La hora de fin tiene que ser posterior a la de inicio.";
    if (obs.trim().length < 3) return "Escribí qué se hizo (al menos 3 letras).";
    return null;
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Hora de inicio</span>
          <Input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} className="h-12 text-lg md:text-lg" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Hora de fin</span>
          <Input type="time" value={fin} onChange={(e) => setFin(e.target.value)} className="h-12 text-lg md:text-lg" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Observación (qué se hizo)</span>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} rows={4} className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {(inicio || fin || obs) && problema() && <p className="text-sm text-muted-foreground">{problema()}</p>}
        <ConfirmActionButton
          label={registro ? "Guardar cambios" : "Guardar"}
          variant="default"
          className="h-12 px-6 text-base"
          disabled={problema() !== null}
          title={registro ? "¿Guardar los cambios?" : "¿Guardar el registro?"}
          description={`Otro: de ${inicio} a ${fin}.`}
          confirmLabel="Guardar"
          successMessage="Registro guardado."
          errorTitle="No se pudo guardar"
          run={async () => {
            const body = { hora_inicio: aIsoArgentina(fecha, inicio), hora_fin: aIsoArgentina(fecha, fin), observaciones: obs.trim() };
            const r = registro ? await llamar<RegistroDTO>(`otros/${enc(registro.id)}`, "PUT", body) : await llamar<RegistroDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/otros`, "POST", body);
            if (!r.ok) return { success: false, message: r.message };
            if (!registro) {
              setInicio("");
              setFin("");
              setObs("");
            }
            onGuardado(r.data);
            return { success: true };
          }}
        />
      </div>
    </div>
  );
}
