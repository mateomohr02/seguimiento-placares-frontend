"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { codigoDeReclamo, digitosDeReclamo, esReclamoValido } from "@/modules/planilla/lib/tipos-registro";
import { enc, llamar } from "../lib/cliente";
import { ACABADOS_MODULO, ETIQUETA_ACABADO_MODULO, ETIQUETA_TIPO_MODULO, formatoHora, plural, resumenDetalle, TIPOS_MODULO, type AcabadoModulo, type TipoModulo } from "../lib/formato";
import type { PedidoTeowinReclamo, ReclamoDTO, ReclamoModuloDTO } from "../types/calidad.types";

const MAX_FILAS = 500;
const MAX_CANTIDAD = 1000;
const SELECT = "h-12 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

interface Fila {
  key: number;
  cantidad: string;
  tipo: TipoModulo | "";
  acabado: AcabadoModulo | "";
  /** Datos que vienen de TeoWin; se mandan tal cual al guardar. */
  modelo: string | null;
  id_escena: number | null;
  descripcion: string | null;
  capitulo: string | null;
}
let proximaKey = 1;
const filaVacia = (cantidad = ""): Fila => ({
  key: proximaKey++,
  cantidad,
  tipo: "",
  acabado: "",
  modelo: null,
  id_escena: null,
  descripcion: null,
  capitulo: null,
});
const aFila = (m: Omit<ReclamoModuloDTO, "id">): Fila => ({
  key: proximaKey++,
  cantidad: String(m.cantidad),
  tipo: m.tipo,
  acabado: m.acabado,
  modelo: m.modelo,
  id_escena: m.id_escena,
  descripcion: m.descripcion,
  capitulo: m.capitulo,
});

/** Mensaje claro para cada error de «Buscar». */
function mensajeTeowin(status: number, codigo: string, original: string): string {
  if (status === 404) return `El número ${codigo} no está en TeoWin.`;
  if (status === 502) return "No se pudo consultar TeoWin. Probá de nuevo en unos minutos.";
  if (status === 400) return "El número TeoWin no es válido.";
  return original;
}

function FormReclamo({ reclamo, estacionId, fecha, onClose, onCambio }: { reclamo: ReclamoDTO | "nuevo" | null; estacionId: string; fecha: string; onClose: () => void; onCambio: () => void }) {
  const edita = reclamo !== null && reclamo !== "nuevo";
  const sinDetalle = edita && reclamo.detalle.length === 0;
  const [digitos, setDigitos] = useState(() => (edita ? digitosDeReclamo(reclamo.codigo) : ""));
  const [pedido, setPedido] = useState(() => (edita ? (reclamo.pedido_recorte ?? "") : ""));
  const [observaciones, setObservaciones] = useState(() => (edita ? (reclamo.observaciones ?? "") : ""));
  // Un reclamo viejo (sin detalle) arranca con una fila con su total, para completar tipo y acabado.
  const [filas, setFilas] = useState<Fila[]>(() => (edita && reclamo.detalle.length > 0 ? reclamo.detalle.map(aFila) : [filaVacia(sinDetalle ? String(reclamo.modulos) : "")]));
  const [error, setError] = useState<string | null>(null);
  const [errorPedido, setErrorPedido] = useState<string | null>(null);
  const [trayendo, setTrayendo] = useState(false);
  /** Número TeoWin del que vienen las filas (si se trajeron). */
  const [traidoDe, setTraidoDe] = useState<string | null>(() => (edita && reclamo.pedido_recorte && reclamo.detalle.length > 0 ? reclamo.pedido_recorte : null));
  const [enviando, setEnviando] = useState(false);

  const total = filas.reduce((s, f) => s + (/^\d+$/.test(f.cantidad) ? Number(f.cantidad) : 0), 0);
  const cambiar = (key: number, cambio: Partial<Fila>) => setFilas((p) => p.map((f) => (f.key === key ? { ...f, ...cambio } : f)));
  // Número TeoWin y filas a mano son excluyentes (diseño.md §23.26): con número, las filas solo salen de TeoWin.
  const conTeowin = pedido.trim() !== "";
  const hayManuales = !traidoDe && filas.some((f) => f.cantidad || f.tipo || f.acabado);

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
    const r = await llamar<PedidoTeowinReclamo>(`reclamos/pedido-teowin/${enc(codigo)}`);
    setTrayendo(false);
    if (!r.ok) return setErrorPedido(mensajeTeowin(r.status, codigo, r.message));
    if (r.data.modulos.length === 0) return setErrorPedido(`El número ${r.data.pedido_codigo} no tiene módulos en TeoWin.`);
    if (r.data.modulos.length > MAX_FILAS) return setErrorPedido(`El número ${r.data.pedido_codigo} tiene ${r.data.modulos.length} módulos; el máximo es ${MAX_FILAS}.`);
    setPedido(r.data.pedido_codigo);
    setTraidoDe(r.data.pedido_codigo);
    setFilas(r.data.modulos.map(aFila));
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const codigo = codigoDeReclamo(digitos);
    if (!esReclamoValido(codigo)) return setError("Falta el número del reclamo (HT- y solo números).");
    if (conTeowin && !traidoDe) return setError("Tocá «Buscar» para cargar los módulos de ese número.");
    if (filas.length === 0) return setError("Cargá al menos una fila con los módulos reclamados.");
    if (filas.length > MAX_FILAS) return setError(`Hay más de ${MAX_FILAS} filas: quitá las que no hagan falta.`);
    for (const [i, f] of filas.entries()) {
      const n = Number(f.cantidad);
      if (!/^\d+$/.test(f.cantidad) || n < 1 || n > MAX_CANTIDAD) return setError(`Fila ${i + 1}: la cantidad tiene que ser un número entero entre 1 y ${MAX_CANTIDAD}.`);
      if (!f.tipo) return setError(`Fila ${i + 1}: elegí el tipo de módulo.`);
      if (!f.acabado) return setError(`Fila ${i + 1}: elegí el acabado.`);
    }
    setError(null);
    setEnviando(true);
    const body = {
      codigo,
      pedido_recorte: traidoDe,
      modulos: filas.map((f) => ({
        cantidad: Number(f.cantidad),
        tipo: f.tipo,
        acabado: f.acabado,
        modelo: f.modelo,
        id_escena: f.id_escena,
        descripcion: f.descripcion,
        capitulo: f.capitulo,
      })),
      observaciones: observaciones.trim() || null,
    };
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
            <Input value={digitos} onChange={(e) => setDigitos(digitosDeReclamo(e.target.value))} inputMode="numeric" placeholder="1234" className="h-12 text-base" autoComplete="off" required />
          </span>
        </label>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="pedido-recorte" className="font-medium">
            Número TeoWin (opcional)
          </label>
          <span className="flex items-center gap-1.5">
            <Input
              id="pedido-recorte"
              value={pedido}
              onChange={(e) => cambiarPedido(e.target.value)}
              disabled={hayManuales}
              title={hayManuales ? "Quitá las filas cargadas a mano para usar un número TeoWin." : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!trayendo) void traer();
                }
              }}
              maxLength={40}
              placeholder="26-03204"
              className="h-12 text-base"
              autoComplete="off"
            />
            <Button type="button" variant="outline" className="h-12 shrink-0 px-4 text-base" onClick={() => void traer()} disabled={trayendo || !conTeowin || hayManuales}>
              {trayendo ? <LoadingDots /> : "Buscar"}
            </Button>
          </span>
        </div>
      </div>
      {errorPedido && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errorPedido}
        </p>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Módulos reclamados</legend>
        {sinDetalle && <p className="text-sm text-muted-foreground">Este reclamo se cargó antes sin detalle (figuraba con {plural(reclamo.modulos, "módulo", "módulos")}). Completá el tipo y el acabado.</p>}
        {conTeowin && !traidoDe ? null : (
          <div className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto pr-1">
            {filas.map((f, i) => (
              <div key={f.key} className="flex flex-col gap-1.5 rounded-lg border p-2">
                <div className="grid grid-cols-[5rem_1fr_1fr] gap-2 sm:grid-cols-[5rem_1fr_1fr_auto]">
                  <Input
                    value={f.cantidad}
                    onChange={(e) =>
                      cambiar(f.key, {
                        cantidad: e.target.value.replace(/\D/g, "").slice(0, 4),
                      })
                    }
                    inputMode="numeric"
                    aria-label={`Fila ${i + 1}: cantidad`}
                    placeholder="Cant."
                    className="h-12 text-base"
                    autoComplete="off"
                  />
                  <select
                    value={f.tipo}
                    onChange={(e) =>
                      cambiar(f.key, {
                        tipo: e.target.value as TipoModulo | "",
                      })
                    }
                    aria-label={`Fila ${i + 1}: tipo`}
                    className={SELECT}
                  >
                    <option value="">Tipo…</option>
                    {TIPOS_MODULO.map((t) => (
                      <option key={t} value={t}>
                        {ETIQUETA_TIPO_MODULO[t]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={f.acabado}
                    onChange={(e) =>
                      cambiar(f.key, {
                        acabado: e.target.value as AcabadoModulo | "",
                      })
                    }
                    aria-label={`Fila ${i + 1}: acabado`}
                    className={SELECT}
                  >
                    <option value="">Acabado…</option>
                    {ACABADOS_MODULO.map((a) => (
                      <option key={a} value={a}>
                        {ETIQUETA_ACABADO_MODULO[a]}
                      </option>
                    ))}
                  </select>
                  <Button type="button" variant="outline" className="col-span-3 h-12 px-4 text-base sm:col-span-1" onClick={() => setFilas((p) => p.filter((x) => x.key !== f.key))} aria-label={`Quitar fila ${i + 1}`}>
                    <Trash2Icon aria-hidden /> Quitar
                  </Button>
                </div>
                {(f.descripcion || f.modelo) && <p className="text-xs text-muted-foreground">{[f.modelo, f.descripcion].filter(Boolean).join(" · ")}</p>}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {conTeowin ? (
            <span />
          ) : (
            <Button type="button" variant="outline" className="h-12 px-4 text-base" onClick={() => setFilas((p) => [...p, filaVacia()])} disabled={filas.length >= MAX_FILAS}>
              <PlusIcon aria-hidden /> Agregar fila
            </Button>
          )}
          <p className="text-base font-medium tabular-nums">Total: {plural(total, "módulo", "módulos")}</p>
        </div>
      </fieldset>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Observaciones (opcional)</span>
        <textarea
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          maxLength={500}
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
                  · {plural(r.modulos, "módulo", "módulos")}
                  {r.pedido_recorte && ` · pedido de recorte ${r.pedido_recorte}`} · {formatoHora(r.creado_en)} · {r.creado_por}
                </span>
                <span className="block text-sm">{resumenDetalle(r.detalle)}</span>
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
        <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          {abierto !== null && <FormReclamo key={abierto === "nuevo" ? "nuevo" : abierto.id} reclamo={abierto} estacionId={estacionId} fecha={fecha} onClose={() => setAbierto(null)} onCambio={onCambio} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
