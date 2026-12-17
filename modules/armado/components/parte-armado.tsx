"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, LockIcon, PencilIcon, ScanLineIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FECHA_MINIMA_PARTE, fechaParteValida, formatoHora, plural } from "@/modules/calidad/lib/formato";
import { enc, llamar } from "../lib/cliente";
import { ETIQUETA_TIPO_ARMADO, formatoDuracion, resumenRegistro } from "../lib/formato";
import type { ArmadoOperarioDTO, ArmadoParteDTO, RegistroDTO, TipoArmado } from "../types/armado.types";
import { DialogoCancelarRegistro } from "./dialogo-cancelar-registro";
import { FormOtro } from "./form-otro";
import { FormReclamo } from "./form-reclamo";

// Parte Diario de Armado (diseño.md §24.6): se arma solo con lo escaneado. Operarios y observaciones se guardan solos
// 1,2 s después del último cambio (con versión para detectar otra pestaña), como en Calidad. Sin permiso de carga, solo lectura.
const AUTOSAVE_MS = 1200;
const COLUMNAS: { tipo: TipoArmado; titulo: string }[] = [
  { tipo: "ALACENA", titulo: "Alacena" },
  { tipo: "BAJO", titulo: "Bajo" },
  { tipo: "COLUMNA", titulo: "Columna" },
  { tipo: "ESPECIAL", titulo: "Especial" },
  { tipo: "CAJONERA", titulo: "Cajonera" },
  { tipo: "CAJONERA_PLACARD", titulo: "Cajonera placard" },
];

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {ayuda && <p className="text-sm text-muted-foreground">{ayuda}</p>}
      </div>
      {children}
    </section>
  );
}

interface FilaPedido {
  pedido: string;
  pedido_id: string | null;
  cliente: string | null;
  porTipo: Record<TipoArmado, number>;
  cajones: number;
}

/** Agrupa los registros Normales vigentes por pedido (la tabla del papel). */
function porPedido(registros: RegistroDTO[]): FilaPedido[] {
  const m = new Map<string, FilaPedido>();
  for (const r of registros) {
    if (r.tipo !== "NORMAL" || r.cancelado_en || !r.pedido_codigo || !r.tipo_armado) continue;
    const f = m.get(r.pedido_codigo) ?? {
      pedido: r.pedido_codigo,
      pedido_id: r.en_app ? r.pedido_id : null,
      cliente: r.cliente,
      porTipo: {
        ALACENA: 0,
        BAJO: 0,
        COLUMNA: 0,
        ESPECIAL: 0,
        CAJONERA: 0,
        CAJONERA_PLACARD: 0,
        OTRO: 0,
      },
      cajones: 0,
    };
    f.porTipo[r.tipo_armado] += 1;
    f.cajones += r.cajones ?? 0;
    m.set(r.pedido_codigo, f);
  }
  return [...m.values()].sort((a, b) => a.pedido.localeCompare(b.pedido, "es", { numeric: true }));
}

function Estado({ r }: { r: RegistroDTO }) {
  return r.cancelado_en ? (
    <Badge variant="outline" title={`${r.cancelado_por}: ${r.motivo_cancelacion}`}>
      Cancelado: {r.motivo_cancelacion}
    </Badge>
  ) : null;
}

export function ParteArmado({ inicial, estacionId, hoy }: { inicial: ArmadoParteDTO; estacionId: string; hoy: string }) {
  const router = useRouter();
  const fecha = inicial.fecha;
  const [parte, setParte] = useState(inicial);
  const puedeCargar = parte.puede_cargar !== false;
  const [cancelando, setCancelando] = useState<RegistroDTO | null>(null);
  const [editando, setEditando] = useState<RegistroDTO | null>(null);
  const [observaciones, setObservaciones] = useState(inicial.observaciones ?? "");
  const [operarios, setOperarios] = useState<ArmadoOperarioDTO[]>(inicial.operarios);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [desactualizado, setDesactualizado] = useState(false);
  const versionRef = useRef(inicial.version);
  const cambiosRef = useRef(0);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const datosRef = useRef({ observaciones, operarios });
  useEffect(() => {
    datosRef.current = { observaciones, operarios };
  });

  const refrescar = useCallback(async () => {
    const r = await llamar<ArmadoParteDTO>(`partes/${enc(estacionId)}/${enc(fecha)}`);
    if (!r.ok) return;
    setParte(r.data);
    if (versionRef.current === null && r.data.version) versionRef.current = r.data.version;
  }, [estacionId, fecha]);

  const guardar = useCallback(() => {
    const tarea = cola.current.then(async () => {
      const visto = cambiosRef.current;
      setGuardando(true);
      const { observaciones: obs, operarios: ops } = datosRef.current;
      const r = await llamar<ArmadoParteDTO>(
        `partes/${enc(estacionId)}/${enc(fecha)}`,
        "PUT",
        {
          observaciones: obs.trim() || null,
          operarios: ops.filter((o) => o.tildado).map((o) => ({ usuario_id: o.usuario_id, nombre: o.nombre })),
          version: versionRef.current ?? undefined,
        },
        { keepalive: true },
      );
      setGuardando(false);
      if (!r.ok) {
        if (r.status === 409 && (r.data as { motivo?: string } | undefined)?.motivo === "PARTE_DESACTUALIZADO") setDesactualizado(true);
        else setErrorGuardado(r.message);
        return false;
      }
      versionRef.current = r.data.version;
      setErrorGuardado(null);
      if (cambiosRef.current === visto) setSucio(false);
      return true;
    });
    cola.current = tarea;
    return tarea;
  }, [estacionId, fecha]);

  useEffect(() => {
    if (!sucio || desactualizado) return;
    const t = setTimeout(() => void guardar(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [sucio, observaciones, operarios, desactualizado, guardar]);

  // Que no se pierda lo editado en el último segundo: se guarda al ocultar la página y al salir de la pantalla.
  const pendienteRef = useRef(false);
  useEffect(() => {
    pendienteRef.current = (sucio || guardando) && !desactualizado;
  });
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === "hidden" && pendienteRef.current) void guardar();
    };
    const antesDeCerrar = (e: BeforeUnloadEvent) => {
      if (pendienteRef.current) e.preventDefault();
    };
    document.addEventListener("visibilitychange", alOcultar);
    window.addEventListener("beforeunload", antesDeCerrar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      window.removeEventListener("beforeunload", antesDeCerrar);
      if (pendienteRef.current) void guardar();
    };
  }, [guardar]);

  const editado = () => {
    cambiosRef.current++;
    setSucio(true);
  };

  async function cambiarFecha(nueva: string) {
    if (!fechaParteValida(nueva, hoy) || nueva === fecha) return;
    if (sucio && !desactualizado) await guardar();
    router.push(`/armado/${enc(estacionId)}?fecha=${nueva}`);
  }

  function alternar(o: ArmadoOperarioDTO) {
    if (!puedeCargar || (o.bloqueado && o.tildado)) return;
    setOperarios((prev) => prev.map((x) => (x === o ? { ...x, tildado: !x.tildado } : x)));
    editado();
  }

  const r = parte.resumen;
  const personas = operarios.filter((o) => o.tildado).length;
  const filas = porPedido(parte.registros);
  const totalTipo = (t: TipoArmado) => filas.reduce((s, f) => s + f.porTipo[t], 0);
  const deTipo = (tipo: RegistroDTO["tipo"]) => parte.registros.filter((x) => x.tipo === tipo);
  const acciones = (x: RegistroDTO, editable: boolean) =>
    puedeCargar && !x.cancelado_en ? (
      <span className="flex shrink-0 gap-2">
        {editable && (
          <Button type="button" variant="outline" className="h-11 px-4 text-base" onClick={() => setEditando(x)}>
            <PencilIcon aria-hidden /> Editar
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 px-4 text-base" onClick={() => setCancelando(x)}>
          Cancelar
        </Button>
      </span>
    ) : null;

  return (
    <div className="flex flex-col gap-5">
      {fecha !== hoy && (
        <p role="status" className="rounded-lg border border-gold/50 bg-gold/10 px-4 py-3 text-base font-medium">
          Estás viendo el parte del {fecha.split("-").reverse().join("/")}, no el de hoy.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border p-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Fecha</span>
          <Input type="date" value={fecha} min={FECHA_MINIMA_PARTE} max={hoy} onChange={(e) => void cambiarFecha(e.target.value)} className="h-12 w-44 text-base" />
        </label>
        <ul className="flex flex-1 flex-wrap items-center gap-2 text-sm" aria-label="Resumen del día">
          <li>
            <Badge variant="default" className="h-7 px-3 text-sm">
              {plural(r.modulos, "módulo armado", "módulos armados")}
            </Badge>
          </li>
          <li>
            <Badge variant="default" className="h-7 px-3 text-sm">
              {plural(r.cajones, "cajón", "cajones")}
            </Badge>
          </li>
          {r.otros_modulos > 0 && (
            <li>
              <Badge variant="secondary" className="h-7 px-3 text-sm">
                {r.otros_modulos} en Otros (no se arman)
              </Badge>
            </li>
          )}
          {r.reprocesos > 0 && (
            <li>
              <Badge variant="secondary" className="h-7 px-3 text-sm">
                {plural(r.reprocesos, "reproceso", "reprocesos")} · {plural(r.piezas_reproceso, "pieza", "piezas")}
              </Badge>
            </li>
          )}
          {r.reclamos > 0 && (
            <li>
              <Badge variant="secondary" className="h-7 px-3 text-sm">
                {plural(r.reclamos, "reclamo", "reclamos")} · {plural(r.modulos_reclamo, "módulo", "módulos")}
              </Badge>
            </li>
          )}
          {r.minutos_otros > 0 && (
            <li>
              <Badge variant="secondary" className="h-7 px-3 text-sm">
                Otros: {formatoDuracion(r.minutos_otros)}
              </Badge>
            </li>
          )}
          <li>
            <Badge variant="outline" className="h-7 px-3 text-sm">
              {plural(personas, "operario", "operarios")}
            </Badge>
          </li>
        </ul>
        <div className="flex flex-col items-end text-right text-xs text-muted-foreground" aria-live="polite">
          <span className="text-sm font-medium text-foreground">{parte.estacion.nombre}</span>
          {guardando ? "Guardando…" : sucio ? "Cambios sin guardar…" : parte.id ? "Todo guardado" : "Sin cambios"}
        </div>
      </div>

      {desactualizado && (
        <p role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Este parte se cambió en otra pestaña o equipo y no se guardaron tus últimos cambios (operarios u observaciones). Recargá para ver lo último.
          <Button type="button" variant="outline" className="h-11 px-4" onClick={() => window.location.reload()}>
            Recargar
          </Button>
        </p>
      )}
      {errorGuardado && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          No se pudo guardar: {errorGuardado}
        </p>
      )}

      {puedeCargar ? (
        <div>
          <Link
            href={`/armado/${enc(estacionId)}/escanear${fecha !== hoy ? `?fecha=${fecha}` : ""}`}
            className="inline-flex h-14 items-center gap-2 rounded-lg bg-primary px-6 text-lg font-semibold text-primary-foreground transition active:scale-[0.99]"
          >
            <ScanLineIcon className="size-5" aria-hidden /> Ir a escanear
          </Link>
        </div>
      ) : (
        <p role="status" className="rounded-lg border bg-muted/50 px-4 py-2 text-sm">
          Estás viendo el parte en solo lectura: para cargar tenés que ser operario de una estación con «Armado».
        </p>
      )}

      <Seccion titulo="Armado del día">
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pedido</TableHead>
                {COLUMNAS.map((c) => (
                  <TableHead key={c.tipo} className="text-right">
                    {c.titulo}
                  </TableHead>
                ))}
                <TableHead className="text-right">Cajones</TableHead>
                <TableHead className="text-right">Otros</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMNAS.length + 3} className="py-6 text-center text-muted-foreground">
                    Todavía no se armó ningún módulo en este día.
                  </TableCell>
                </TableRow>
              )}
              {filas.map((f) => (
                <TableRow key={f.pedido}>
                  <TableCell className="font-medium">
                    {f.pedido_id ? (
                      <Link href={`/pedidos/${f.pedido_id}`} className="inline-flex min-h-10 items-center underline underline-offset-4 hover:text-primary">
                        {f.pedido}
                      </Link>
                    ) : (
                      f.pedido
                    )}
                    {f.cliente && <span className="block text-xs font-normal text-muted-foreground">{f.cliente}</span>}
                  </TableCell>
                  {COLUMNAS.map((c) => (
                    <TableCell key={c.tipo} className="text-right tabular-nums">
                      {f.porTipo[c.tipo] || "—"}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">{f.cajones || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{f.porTipo.OTRO || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            {filas.length > 0 && (
              <TableFooter>
                <TableRow className="font-semibold">
                  <TableCell>Total</TableCell>
                  {COLUMNAS.map((c) => (
                    <TableCell key={c.tipo} className="text-right tabular-nums">
                      {totalTipo(c.tipo)}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">{filas.reduce((s, f) => s + f.cajones, 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{totalTipo("OTRO")}</TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      </Seccion>

      {deTipo("NORMAL").length > 0 && (
        <Seccion titulo={`Escaneos (${deTipo("NORMAL").length})`}>
          <div className="max-h-[28rem] overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hora</TableHead>
                  <TableHead>Pedido · Módulo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead>Quién</TableHead>
                  <TableHead className="text-right">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deTipo("NORMAL").map((x) => (
                  <TableRow key={x.id} className={x.cancelado_en ? "text-muted-foreground" : undefined}>
                    <TableCell className="tabular-nums">{formatoHora(x.creado_en)}</TableCell>
                    <TableCell className="font-medium whitespace-nowrap">
                      {x.en_app && x.pedido_id ? (
                        <Link href={`/pedidos/${x.pedido_id}`} className="underline underline-offset-4 hover:text-primary">
                          {resumenRegistro(x)}
                        </Link>
                      ) : (
                        resumenRegistro(x)
                      )}
                      {!x.en_app && (
                        <Badge variant="destructive" className="ml-2">
                          No está en la app
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{x.tipo_armado ? ETIQUETA_TIPO_ARMADO[x.tipo_armado] : "—"}</TableCell>
                    <TableCell className={`max-w-72 truncate ${x.cancelado_en ? "line-through" : ""}`} title={x.descripcion ?? undefined}>
                      {x.descripcion}
                    </TableCell>
                    <TableCell>{x.creado_por}</TableCell>
                    <TableCell><div className="flex justify-end">{x.cancelado_en ? <Estado r={x} /> : (acciones(x, false) ?? "Armado")}</div></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Seccion>
      )}

      {deTipo("REPROCESO").length > 0 && (
        <Seccion titulo="Reprocesos">
          {
            <ul className="flex flex-col gap-1.5">
              {deTipo("REPROCESO").map((x) => (
                <li key={x.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${x.cancelado_en ? "text-muted-foreground" : ""}`}>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{resumenRegistro(x)}</span> · {formatoHora(x.creado_en)} · {x.creado_por}
                    <span className="block">{x.piezas.map((p) => `${p.cantidad} × ${p.descripcion ?? p.articulo}`).join("; ")}</span>
                    {x.observaciones && <span className="block text-muted-foreground">{x.observaciones}</span>}
                    <Estado r={x} />
                  </span>
                  {acciones(x, false)}
                </li>
              ))}
            </ul>
          }
        </Seccion>
      )}

      {deTipo("RECLAMO").length > 0 && (
        <Seccion titulo="Reclamos">
          {
            <ul className="flex flex-col gap-1.5">
              {deTipo("RECLAMO").map((x) => (
                <li key={x.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${x.cancelado_en ? "text-muted-foreground" : ""}`}>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{x.codigo_reclamo}</span>
                    {x.pedido_recorte && ` · pedido de recorte ${x.pedido_recorte}`} · {formatoHora(x.creado_en)} · {x.creado_por}
                    <span className="block">
                      {x.modulos.map((m) => `${m.cantidad} ${ETIQUETA_TIPO_ARMADO[m.tipo_armado]}${m.id_escena ? ` (mód. ${m.id_escena})` : ""}${m.cajones ? ` · ${m.cajones} caj.` : ""}`).join("; ")}
                    </span>
                    {x.observaciones && <span className="block text-muted-foreground">{x.observaciones}</span>}
                    <Estado r={x} />
                  </span>
                  {acciones(x, true)}
                </li>
              ))}
            </ul>
          }
        </Seccion>
      )}

      {deTipo("OTRO").length > 0 && (
        <Seccion titulo="Otros (horas)">
          {
            <ul className="flex flex-col gap-1.5">
              {deTipo("OTRO").map((x) => (
                <li key={x.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${x.cancelado_en ? "text-muted-foreground" : ""}`}>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium tabular-nums">
                      {x.hora_inicio ? formatoHora(x.hora_inicio) : "—"} a {x.hora_fin ? formatoHora(x.hora_fin) : "—"}
                    </span>{" "}
                    · {x.creado_por}
                    <span className="block">{x.observaciones}</span>
                    <Estado r={x} />
                  </span>
                  {acciones(x, true)}
                </li>
              ))}
            </ul>
          }
        </Seccion>
      )}

      <Seccion titulo="Operarios y observaciones" ayuda={puedeCargar ? "Tocá a las personas que trabajaron hoy en Armado. Se guarda solo." : undefined}>
        <div role="group" aria-label="Operarios" className="flex flex-wrap gap-2">
          {operarios.length === 0 && <span className="text-sm text-muted-foreground">La estación todavía no tiene operarios. Pedile a técnica que los asigne.</span>}
          {operarios.map((o) => {
            const fijo = o.bloqueado && o.tildado;
            return (
              <button
                key={o.usuario_id ?? `h-${o.nombre}`}
                type="button"
                role="checkbox"
                aria-checked={o.tildado}
                aria-disabled={fijo || !puedeCargar || undefined}
                title={fijo ? "Ya figura en este parte: no se puede quitar" : undefined}
                onClick={() => alternar(o)}
                disabled={!puedeCargar}
                className={`inline-flex h-12 items-center gap-1.5 rounded-full border px-5 text-base font-medium transition ${o.tildado ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"} ${fijo ? "cursor-not-allowed opacity-90" : "active:scale-[0.98]"}`}
              >
                {fijo ? <LockIcon className="size-4" aria-hidden /> : o.tildado && <CheckIcon className="size-4" aria-hidden />} {o.nombre}
              </button>
            );
          })}
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Observaciones del día</span>
          <textarea
            value={observaciones}
            onChange={(e) => {
              setObservaciones(e.target.value);
              editado();
            }}
            maxLength={2000}
            rows={3}
            readOnly={!puedeCargar}
            className="rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </label>
      </Seccion>

      <DialogoCancelarRegistro
        registro={cancelando}
        onClose={() => setCancelando(null)}
        onHecho={() => {
          setCancelando(null);
          void refrescar();
        }}
      />
      <Dialog open={editando !== null} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg">{editando?.tipo === "RECLAMO" ? `Editar reclamo ${editando.codigo_reclamo}` : "Editar registro"}</DialogTitle>
          </DialogHeader>
          {editando &&
            (editando.tipo === "RECLAMO" ? (
              <FormReclamo
                key={editando.id}
                estacionId={estacionId}
                fecha={fecha}
                registro={editando}
                onGuardado={() => {
                  setEditando(null);
                  void refrescar();
                }}
              />
            ) : (
              <FormOtro
                key={editando.id}
                estacionId={estacionId}
                fecha={fecha}
                registro={editando}
                onGuardado={() => {
                  setEditando(null);
                  void refrescar();
                }}
              />
            ))}
          <Button type="button" variant="outline" className="h-12 text-base" onClick={() => setEditando(null)}>
            Cerrar sin guardar
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
