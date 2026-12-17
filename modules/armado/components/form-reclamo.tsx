"use client";

import { useState } from "react";
import { PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { plural } from "@/modules/calidad/lib/formato";
import { codigoDeReclamo, digitosDeReclamo, esReclamoValido } from "@/modules/planilla/lib/tipos-registro";
import { enc, llamar } from "../lib/cliente";
import { ETIQUETA_TIPO_ARMADO, TIPOS_ARMADO } from "../lib/formato";
import type { ModuloTeowinReclamo, RegistroDTO, TipoArmado } from "../types/armado.types";

const MAX_FILAS = 500;
const MAX_CANTIDAD = 1000;
const SELECT = "h-12 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

interface Fila {
  key: number;
  /** Las que vienen de TeoWin se eligen con la casilla; las manuales y las de una edición siempre cuentan. */
  incluida: boolean;
  deTeowin: boolean;
  cantidad: string;
  tipo: TipoArmado | "";
  id_escena: number | null;
  descripcion: string | null;
  cajones: string;
}
let proximaKey = 1;
const filaVacia = (): Fila => ({ key: proximaKey++, incluida: true, deTeowin: false, cantidad: "", tipo: "", id_escena: null, descripcion: null, cajones: "" });
const deTeowin = (m: ModuloTeowinReclamo): Fila => ({ key: proximaKey++, incluida: false, deTeowin: true, cantidad: "1", tipo: m.tipo_armado, id_escena: m.id_escena, descripcion: m.descripcion, cajones: m.cajones === null ? "" : String(m.cajones) });
const deRegistro = (m: RegistroDTO["modulos"][number]): Fila => ({ key: proximaKey++, incluida: true, deTeowin: false, cantidad: String(m.cantidad), tipo: m.tipo_armado, id_escena: m.id_escena, descripcion: m.descripcion, cajones: m.cajones === null ? "" : String(m.cajones) });

function mensajeTeowin(status: number, codigo: string, original: string): string {
  if (status === 404) return `El número ${codigo} no está en TeoWin.`;
  if (status === 502) return "No se pudo consultar TeoWin. Probá de nuevo en unos minutos.";
  if (status === 400) return "El número TeoWin no es válido.";
  return original;
}

// Reclamo (diseño.md §24.1): código HT obligatorio; pedido de recorte opcional que trae los módulos de TeoWin (se eligen cuáles y cuántos)
// o filas a mano. Va aparte de lo armado. Con `registro` edita (reemplaza el detalle).
export function FormReclamo({ estacionId, fecha, registro, onGuardado }: { estacionId: string; fecha: string; registro?: RegistroDTO; onGuardado: (r: RegistroDTO) => void }) {
  const [digitos, setDigitos] = useState(() => digitosDeReclamo(registro?.codigo_reclamo ?? ""));
  const [pedido, setPedido] = useState(registro?.pedido_recorte ?? "");
  const [obs, setObs] = useState(registro?.observaciones ?? "");
  const [filas, setFilas] = useState<Fila[]>(() => (registro && registro.modulos.length > 0 ? registro.modulos.map(deRegistro) : [filaVacia()]));
  const [traidoDe, setTraidoDe] = useState<string | null>(registro?.pedido_recorte && registro.modulos.length > 0 ? registro.pedido_recorte : null);
  const [errorPedido, setErrorPedido] = useState<string | null>(null);
  const [trayendo, setTrayendo] = useState(false);

  const conTeowin = pedido.trim() !== "";
  const hayManuales = !traidoDe && filas.some((f) => f.cantidad || f.tipo);
  const incluidas = filas.filter((f) => f.incluida);
  const total = incluidas.reduce((s, f) => s + (/^\d+$/.test(f.cantidad) ? Number(f.cantidad) : 0), 0);
  const cambiar = (key: number, c: Partial<Fila>) => setFilas((p) => p.map((f) => (f.key === key ? { ...f, ...c } : f)));

  function cambiarPedido(v: string) {
    setPedido(v);
    setErrorPedido(null);
    // Otro número (o ninguno): las filas traídas ya no corresponden.
    if (traidoDe && v.trim().toUpperCase() !== traidoDe.toUpperCase()) {
      setTraidoDe(null);
      setFilas([filaVacia()]);
    }
  }

  async function traer() {
    const codigo = pedido.trim();
    if (!codigo) return;
    setErrorPedido(null);
    setTrayendo(true);
    const r = await llamar<ModuloTeowinReclamo[]>(`reclamos/pedido-teowin/${enc(codigo)}`);
    setTrayendo(false);
    if (!r.ok) return setErrorPedido(mensajeTeowin(r.status, codigo, r.message));
    if (r.data.length === 0) return setErrorPedido(`El número ${codigo} no tiene módulos en TeoWin.`);
    if (r.data.length > MAX_FILAS) return setErrorPedido(`El número ${codigo} tiene ${r.data.length} módulos; el máximo es ${MAX_FILAS}.`);
    setTraidoDe(codigo);
    setFilas(r.data.map(deTeowin));
  }

  const codigo = codigoDeReclamo(digitos);
  function problema(): string | null {
    if (!esReclamoValido(codigo)) return "Falta el número del reclamo (HT- y solo números).";
    if (conTeowin && !traidoDe) return "Tocá «Buscar» para traer los módulos de ese número.";
    if (incluidas.length === 0) return traidoDe ? "Marcá al menos un módulo reclamado." : "Cargá al menos una fila con los módulos reclamados.";
    for (const [i, f] of incluidas.entries()) {
      const n = Number(f.cantidad);
      if (!/^\d+$/.test(f.cantidad) || n < 1 || n > MAX_CANTIDAD) return `Fila ${i + 1}: la cantidad tiene que ser un entero entre 1 y ${MAX_CANTIDAD}.`;
      if (!f.tipo) return `Fila ${i + 1}: elegí el tipo de módulo.`;
    }
    return null;
  }
  const falla = problema();

  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Código del reclamo (obligatorio)</span>
          <span className="flex items-center gap-1.5">
            <span className="text-lg font-semibold">HT-</span>
            <Input value={digitos} onChange={(e) => setDigitos(digitosDeReclamo(e.target.value))} inputMode="numeric" placeholder="1234" className="h-12 text-lg md:text-lg" autoComplete="off" />
          </span>
        </label>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="pedido-recorte" className="font-medium">Pedido de recorte (opcional)</label>
          <span className="flex items-center gap-1.5">
            <Input
              id="pedido-recorte"
              value={pedido}
              onChange={(e) => cambiarPedido(e.target.value)}
              disabled={hayManuales}
              title={hayManuales ? "Quitá las filas cargadas a mano para usar un pedido de recorte." : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!trayendo) void traer();
                }
              }}
              maxLength={40}
              placeholder="26-03204"
              className="h-12 text-lg md:text-lg"
              autoComplete="off"
            />
            {traidoDe ? (
              <Button type="button" variant="outline" className="h-12 shrink-0 px-4 text-base" onClick={() => cambiarPedido("")}>
                <XIcon aria-hidden /> Quitar pedido
              </Button>
            ) : (
              <Button type="button" variant="outline" className="h-12 shrink-0 px-4 text-base" onClick={() => void traer()} disabled={trayendo || !conTeowin || hayManuales}>
                {trayendo ? <LoadingDots /> : "Buscar"}
              </Button>
            )}
          </span>
        </div>
      </div>
      {errorPedido && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorPedido}</p>}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{traidoDe ? `Módulos del pedido ${traidoDe}: marcá los reclamados y su cantidad` : "Módulos reclamados"}</legend>
        {traidoDe && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setFilas((p) => p.map((f) => (f.deTeowin ? { ...f, incluida: true } : f)))}>Marcar todos</Button>
            <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setFilas((p) => p.map((f) => (f.deTeowin ? { ...f, incluida: false } : f)))}>Ninguno</Button>
          </div>
        )}
        {conTeowin && !traidoDe ? null : (
          <div className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto pr-1">
            {filas.map((f, i) => (
              <div key={f.key} className={cn("flex flex-col gap-1.5 rounded-lg border p-2", f.deTeowin && f.incluida && "border-primary bg-primary/5")}>
                {f.deTeowin ? (
                  <div className="flex items-center gap-3">
                    <input type="checkbox" className="size-6 shrink-0 accent-primary" checked={f.incluida} onChange={(e) => cambiar(f.key, { incluida: e.target.checked })} aria-label={`Incluir el módulo ${f.id_escena}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium">Módulo {f.id_escena} · {f.descripcion}</span>
                      <span className="block text-xs text-muted-foreground">{f.tipo ? ETIQUETA_TIPO_ARMADO[f.tipo] : ""}{f.cajones ? ` · ${f.cajones} cajones` : ""}</span>
                    </span>
                    <Input value={f.cantidad} onChange={(e) => cambiar(f.key, { cantidad: e.target.value.replace(/\D/g, "").slice(0, 4) })} inputMode="numeric" aria-label={`Cantidad del módulo ${f.id_escena}`} disabled={!f.incluida} className="h-12 w-20 text-center text-lg md:text-lg" autoComplete="off" />
                  </div>
                ) : (
                  <div className="grid grid-cols-[5rem_1fr_5rem] gap-2 sm:grid-cols-[5rem_1fr_6rem_auto]">
                    <Input value={f.cantidad} onChange={(e) => cambiar(f.key, { cantidad: e.target.value.replace(/\D/g, "").slice(0, 4) })} inputMode="numeric" aria-label={`Fila ${i + 1}: cantidad`} placeholder="Cant." className="h-12 text-base" autoComplete="off" />
                    <select value={f.tipo} onChange={(e) => cambiar(f.key, { tipo: e.target.value as TipoArmado | "" })} aria-label={`Fila ${i + 1}: tipo`} className={SELECT}>
                      <option value="">Tipo…</option>
                      {TIPOS_ARMADO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO_ARMADO[t]}</option>)}
                    </select>
                    <Input value={f.cajones} onChange={(e) => cambiar(f.key, { cajones: e.target.value.replace(/\D/g, "").slice(0, 3) })} inputMode="numeric" aria-label={`Fila ${i + 1}: cajones`} placeholder="Cajones" className="h-12 text-base" autoComplete="off" />
                    <Button type="button" variant="outline" className="col-span-3 h-12 px-4 text-base sm:col-span-1" onClick={() => setFilas((p) => p.filter((x) => x.key !== f.key))} aria-label={`Quitar fila ${i + 1}`}>
                      <Trash2Icon aria-hidden /> Quitar
                    </Button>
                  </div>
                )}
                {!f.deTeowin && f.descripcion && <p className="text-xs text-muted-foreground">{f.descripcion}</p>}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {conTeowin ? <span /> : (
            <Button type="button" variant="outline" className="h-12 px-4 text-base" onClick={() => setFilas((p) => [...p, filaVacia()])} disabled={filas.length >= MAX_FILAS}>
              <PlusIcon aria-hidden /> Agregar fila
            </Button>
          )}
          <p className="text-base font-medium tabular-nums">Total: {plural(total, "módulo", "módulos")}</p>
        </div>
      </fieldset>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Observaciones (opcional)</span>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} rows={3} className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {falla && (codigo || incluidas.some((f) => f.cantidad)) && <p className="text-sm text-muted-foreground">{falla}</p>}
        <ConfirmActionButton
          label={registro ? "Guardar cambios" : "Guardar reclamo"}
          variant="default"
          className="h-12 px-6 text-base"
          disabled={falla !== null}
          title={registro ? "¿Guardar los cambios?" : "¿Guardar el reclamo?"}
          description={`Reclamo ${codigo}: ${plural(total, "módulo", "módulos")}. No suma a los módulos armados.`}
          confirmLabel="Guardar"
          successMessage={`Reclamo ${codigo} guardado.`}
          errorTitle="No se pudo guardar el reclamo"
          run={async () => {
            const body = {
              codigo_reclamo: codigo,
              pedido_recorte: traidoDe ?? undefined,
              modulos: incluidas.map((f) => ({
                cantidad: Number(f.cantidad),
                tipo_armado: f.tipo as TipoArmado,
                id_escena: f.id_escena ?? undefined,
                descripcion: f.descripcion ?? undefined,
                cajones: f.cajones ? Number(f.cajones) : undefined,
              })),
              observaciones: obs.trim() || undefined,
            };
            const r = registro ? await llamar<RegistroDTO>(`reclamos/${enc(registro.id)}`, "PUT", body) : await llamar<RegistroDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/reclamos`, "POST", body);
            if (!r.ok) return { success: false, message: r.message };
            if (!registro) {
              setDigitos("");
              setPedido("");
              setObs("");
              setTraidoDe(null);
              setFilas([filaVacia()]);
            }
            onGuardado(r.data);
            return { success: true };
          }}
        />
      </div>
    </div>
  );
}
