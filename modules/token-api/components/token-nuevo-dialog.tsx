"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { etiquetaRol } from "@/modules/usuario/types/usuario.types";
import { crearTokenAction } from "../actions/token-api.actions";
import { DIAS_MAX, DIAS_POR_DEFECTO, type UsuarioConToken } from "../types/token-api.types";
import type { SecretoVisible } from "./token-secreto-dialog";

const SELECT =
  "h-11 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

// Alta de un token: persona, nombre (por ejemplo la PC donde se va a usar) y días de duración.
export function TokenNuevoDialog({ usuarios, onCreado }: { usuarios: UsuarioConToken[]; onCreado: (s: SecretoVisible) => void }) {
  const [usuarioId, setUsuarioId] = useState("");
  const [nombre, setNombre] = useState("");
  const [dias, setDias] = useState(String(DIAS_POR_DEFECTO));

  const diasNum = Number(dias);
  const diasOk = Number.isInteger(diasNum) && diasNum >= 1 && diasNum <= DIAS_MAX;
  const nombreOk = nombre.trim().length >= 1 && nombre.trim().length <= 60;

  const campos = (
    <span className="mt-2 flex flex-col gap-3 text-foreground">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Persona</span>
        <select value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)} className={SELECT}>
          <option value="">Elegí una persona…</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre_completo} ({etiquetaRol(u.rol)})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nombre del token</span>
        <Input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: PC oficina técnica" autoComplete="off" className="h-11" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Dura (días, de 1 a {DIAS_MAX})</span>
        <Input type="number" inputMode="numeric" min={1} max={DIAS_MAX} value={dias} onChange={(e) => setDias(e.target.value)} className="h-11 w-32" />
      </label>
    </span>
  );

  // Todo en un solo diálogo de confirmación (sin diálogos anidados): los campos van dentro de la descripción.
  return (
    <ConfirmActionButton
      variant="default"
      className="h-11 px-4"
      label={
        <>
          <PlusIcon /> Nuevo token
        </>
      }
      title="Nuevo token del MCP"
      description={
        <>
          El token da acceso a Claude con el rol de la persona elegida. Siempre vence. Se muestra completo una sola vez.
          {campos}
        </>
      }
      confirmLabel="Crear token"
      successMessage="Token creado."
      errorTitle="No se pudo crear el token"
      run={async () => {
        if (usuarioId === "") return { success: false, message: "Elegí la persona." };
        if (!nombreOk) return { success: false, message: "El nombre del token tiene que tener entre 1 y 60 letras." };
        if (!diasOk) return { success: false, message: `Los días tienen que ser un número entre 1 y ${DIAS_MAX}.` };
        const r = await crearTokenAction({ usuario_id: usuarioId, nombre: nombre.trim(), dias: diasNum });
        if (r.success) {
          setUsuarioId("");
          setNombre("");
          setDias(String(DIAS_POR_DEFECTO));
          onCreado({ nombre: r.nombre, secreto: r.secreto });
        }
        return r;
      }}
    />
  );
}
