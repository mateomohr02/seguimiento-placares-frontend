"use client";

import { useState } from "react";
import { BanIcon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { eliminarTokenAction, regenerarTokenAction, revocarTokenAction } from "../actions/token-api.actions";
import { DIAS_AVISO, type EstadoToken, type TokenApi, type UsuarioConToken } from "../types/token-api.types";
import { etiquetaRol } from "@/modules/usuario/types/usuario.types";
import { TokenExtenderDialog } from "./token-extender-dialog";
import { TokenNuevoDialog } from "./token-nuevo-dialog";
import { TokenSecretoDialog, type SecretoVisible } from "./token-secreto-dialog";

const DIA_MS = 86_400_000;

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { dateStyle: "short" });
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });

const ESTADO: Record<EstadoToken, { etiqueta: string; clase: string }> = {
  ACTIVO: { etiqueta: "Activo", clase: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  VENCIDO: { etiqueta: "Vencido", clase: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  REVOCADO: { etiqueta: "Revocado", clase: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
};

/** Días que faltan para vencer (redondeado hacia arriba); null si no está activo. */
function diasRestantes(t: TokenApi): number | null {
  if (t.estado !== "ACTIVO") return null;
  return Math.max(0, Math.ceil((new Date(t.vence_en).getTime() - Date.now()) / DIA_MS));
}

// Panel de tokens del MCP (admin, permiso tokens.gestionar): lista, alta, regenerar, extender, revocar y eliminar.
// El secreto de un token nuevo o regenerado vive solo en el estado de este panel mientras el diálogo está abierto.
export function TokensPanel({ tokens, usuarios }: { tokens: TokenApi[]; usuarios: UsuarioConToken[] }) {
  const [secreto, setSecreto] = useState<SecretoVisible | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="max-w-3xl flex-1 text-sm text-muted-foreground">
          Un token deja que Claude consulte la app con el rol de una persona (admin, técnica o gerencia). Siempre vence. Se muestra completo una sola vez, al
          crearlo o regenerarlo; después solo se ve el comienzo.
        </p>
        <TokenNuevoDialog usuarios={usuarios} onCreado={setSecreto} />
      </div>

      <ul className="flex flex-col gap-2">
        {tokens.map((t) => {
          const dias = diasRestantes(t);
          const porVencer = dias !== null && dias <= DIAS_AVISO;
          const estado = ESTADO[t.estado];
          return (
            <li key={t.id} className={`flex flex-col gap-3 rounded-lg border p-3 lg:flex-row lg:items-center ${t.estado === "ACTIVO" ? "" : "bg-muted/40"}`}>
              <div className="grid flex-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2 xl:grid-cols-[minmax(10rem,1.3fr)_minmax(9rem,1.2fr)_minmax(9rem,1.2fr)_minmax(8rem,1fr)_7rem]">
                <div className="flex flex-col">
                  <span className="font-semibold">{t.usuario.nombre_completo}</span>
                  <span className="text-xs text-muted-foreground">{etiquetaRol(t.usuario.rol)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-medium">{t.nombre}</span>
                  <span className="font-mono text-xs text-muted-foreground">{t.prefijo}…</span>
                </div>
                <div className="flex flex-col">
                  <span>Creado {fecha(t.creado_en)}</span>
                  <span className="text-xs text-muted-foreground">por {t.creado_por_nombre ?? "—"}</span>
                </div>
                <div className="flex flex-col">
                  <span>Vence {fecha(t.vence_en)}</span>
                  {porVencer && (
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {dias === 0 ? "Vence hoy" : dias === 1 ? "Falta 1 día" : `Faltan ${dias} días`}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">Último uso: {t.ultimo_uso_en ? fechaHora(t.ultimo_uso_en) : "Nunca"}</span>
                </div>
                <div>
                  <Badge className={`h-6 px-2.5 text-sm ${estado.clase}`}>{estado.etiqueta}</Badge>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {t.estado !== "REVOCADO" && <TokenExtenderDialog token={t} />}
                <ConfirmActionButton
                  className="h-11 px-3"
                  label={
                    <>
                      <RefreshCwIcon /> Regenerar
                    </>
                  }
                  title={`¿Regenerar «${t.nombre}»?`}
                  description="El token actual deja de funcionar y se crea uno nuevo para la misma persona. El nuevo se muestra una sola vez."
                  confirmLabel="Regenerar"
                  successMessage="Token regenerado."
                  errorTitle="No se pudo regenerar el token"
                  run={async () => {
                    const r = await regenerarTokenAction(t.id);
                    if (r.success) setSecreto({ nombre: r.nombre, secreto: r.secreto });
                    return r;
                  }}
                />
                {t.estado === "ACTIVO" && (
                  <ConfirmActionButton
                    variant="destructive"
                    className="h-11 px-3"
                    label={
                      <>
                        <BanIcon /> Revocar
                      </>
                    }
                    title={`¿Revocar «${t.nombre}»?`}
                    description="El token deja de funcionar ya mismo. Queda en la lista como revocado."
                    confirmLabel="Revocar"
                    successMessage="Token revocado."
                    errorTitle="No se pudo revocar el token"
                    run={() => revocarTokenAction(t.id)}
                  />
                )}
                <ConfirmActionButton
                  variant="destructive"
                  className="h-11 px-3"
                  label={
                    <>
                      <Trash2Icon /> Eliminar
                    </>
                  }
                  title={`¿Eliminar «${t.nombre}»?`}
                  description="Desaparece de la lista y, si estaba activo, deja de funcionar. No se puede deshacer."
                  confirmLabel="Eliminar"
                  successMessage="Token eliminado."
                  errorTitle="No se pudo eliminar el token"
                  run={() => eliminarTokenAction(t.id)}
                />
              </div>
            </li>
          );
        })}
        {tokens.length === 0 && <li className="rounded-lg border p-4 text-sm text-muted-foreground">Todavía no hay tokens. Creá el primero con «Nuevo token».</li>}
      </ul>

      <TokenSecretoDialog secreto={secreto} onCerrar={() => setSecreto(null)} />
    </div>
  );
}
