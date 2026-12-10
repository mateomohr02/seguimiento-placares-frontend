"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, LockIcon, ScanLineIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { enc, llamar } from "../lib/cliente";
import { FECHA_MINIMA_PARTE, fechaParteValida, plural } from "../lib/formato";
import type { AvanceDTO, ControlDTO, OperarioParteDTO, ParteDTO } from "../types/calidad.types";
import { DialogoCancelar, DialogoRevisionFinal } from "./dialogos";
import { ListaDia } from "./lista-dia";
import { MarcarAMano } from "./marcar-a-mano";
import { PedidosTerminados } from "./pedidos-terminados";

// Parte diario de Fin de línea: el registro del día (diseño.md §23.11 punto 5). Se escanea en /calidad/<estación>/escanear;
// acá se ve lo controlado, los pedidos terminados, operarios y observaciones (se guardan solos 1,2 s después del último cambio,
// con versión para detectar otra pestaña). Sin permiso de carga (técnica, gerencia, admin) todo es solo lectura.
const AUTOSAVE_MS = 1200;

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

export function ParteCalidad({ inicial, estacionId, hoy, puedeElegirEstacion }: { inicial: ParteDTO; estacionId: string; hoy: string; puedeElegirEstacion: boolean }) {
  const router = useRouter();
  const fecha = inicial.fecha;
  const [parte, setParte] = useState(inicial);
  const puedeCargar = parte.puede_cargar !== false;
  const [cancelando, setCancelando] = useState<ControlDTO | null>(null);
  const [revision, setRevision] = useState<AvanceDTO | null>(null);
  // Lo que se edita acá (no se pisa al refrescar la lista).
  const [observaciones, setObservaciones] = useState(inicial.observaciones ?? "");
  const [operarios, setOperarios] = useState<OperarioParteDTO[]>(inicial.operarios);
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
    const r = await llamar<ParteDTO>(`partes/${enc(estacionId)}/${enc(fecha)}`);
    if (!r.ok) return;
    setParte(r.data);
    // La versión solo se adopta si el parte todavía no existía (lo creó un escaneo); si no, otra pestaña que lo cambió se detecta con el 409.
    if (versionRef.current === null && r.data.version) versionRef.current = r.data.version;
  }, [estacionId, fecha]);

  const guardar = useCallback(() => {
    const tarea = cola.current.then(async () => {
      const visto = cambiosRef.current;
      setGuardando(true);
      const { observaciones: obs, operarios: ops } = datosRef.current;
      const r = await llamar<ParteDTO>(`partes/${enc(estacionId)}/${enc(fecha)}`, "PUT", {
        observaciones: obs.trim() || null,
        operarios: ops.filter((o) => o.tildado).map((o) => ({ usuario_id: o.usuario_id, nombre: o.nombre })),
        version: versionRef.current ?? undefined,
      }, { keepalive: true });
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

  // Que no se pierda lo editado en el último segundo: se guarda al ocultar la página (cerrar, cambiar de app en la tablet)
  // y al ir a otra pantalla de la app; en PC, el navegador además avisa antes de cerrar con cambios pendientes.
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
      if (pendienteRef.current) void guardar(); // se va de la pantalla (otro enlace de la app)
    };
  }, [guardar]);

  const editado = () => {
    cambiosRef.current++;
    setSucio(true);
  };

  async function cambiarFecha(nueva: string) {
    if (!fechaParteValida(nueva, hoy) || nueva === fecha) return; // año a medio tipear o fuera de rango: se ignora
    if (sucio && !desactualizado) await guardar();
    router.push(`/calidad/${enc(estacionId)}?fecha=${nueva}`);
  }

  function alternar(o: OperarioParteDTO) {
    if (!puedeCargar || (o.bloqueado && o.tildado)) return;
    setOperarios((prev) => prev.map((x) => (x === o ? { ...x, tildado: !x.tildado } : x)));
    editado();
  }

  const personas = operarios.filter((o) => o.tildado).length;
  const r = parte.resumen;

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
          <li><Badge variant="default" className="h-7 px-3 text-sm">{plural(r.modulos, "módulo", "módulos")}</Badge></li>
          <li><Badge variant="secondary" className="h-7 px-3 text-sm">{plural(r.accesorios, "accesorio", "accesorios")}</Badge></li>
          {r.no_en_app > 0 && <li><Badge variant="destructive" className="h-7 px-3 text-sm">{r.no_en_app} {r.no_en_app === 1 ? "no está cargado" : "no están cargados"}</Badge></li>}
          {r.cancelados > 0 && <li><Badge variant="outline" className="h-7 px-3 text-sm">{plural(r.cancelados, "cancelado", "cancelados")}</Badge></li>}
          <li><Badge variant="outline" className="h-7 px-3 text-sm">{plural(personas, "operario", "operarios")}</Badge></li>
        </ul>
        <div className="flex flex-col items-end text-right text-xs text-muted-foreground" aria-live="polite">
          <span className="text-sm font-medium text-foreground">{parte.estacion.nombre}</span>
          {guardando ? "Guardando…" : sucio ? "Cambios sin guardar…" : parte.id ? "Todo guardado" : "Sin cambios"}
          {puedeElegirEstacion && (
            <button type="button" onClick={() => router.push("/calidad/parte?elegir=1")} className="underline underline-offset-4">
              Cambiar de estación
            </button>
          )}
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
      {errorGuardado && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">No se pudo guardar: {errorGuardado}</p>}

      <div className="flex flex-wrap items-center gap-3">
        {puedeCargar ? (
          <Link href={`/calidad/${enc(estacionId)}/escanear${fecha !== hoy ? `?fecha=${fecha}` : ""}`} className="inline-flex h-14 items-center gap-2 rounded-lg bg-primary px-6 text-lg font-semibold text-primary-foreground transition active:scale-[0.99]">
            <ScanLineIcon className="size-5" aria-hidden /> Ir a escanear
          </Link>
        ) : (
          <p role="status" className="rounded-lg border bg-muted/50 px-4 py-2 text-sm">Estás viendo el parte en solo lectura: para cargar tenés que ser operario de una estación con «Fin de línea».</p>
        )}
        <Link href={`/calidad/reclamos/${enc(estacionId)}${fecha !== hoy ? `?fecha=${fecha}` : ""}`} className="text-sm underline underline-offset-4">
          Ver los reclamos del día ({parte.reclamos.length})
        </Link>
      </div>

      <Seccion titulo="Controlado en el día" ayuda={puedeCargar ? "Lo más reciente arriba. Podés cancelar una marca." : "Lo más reciente arriba."}>
        <ListaDia controles={parte.controles} onCancelar={setCancelando} onCambio={() => void refrescar()} soloLectura={!puedeCargar} />
      </Seccion>

      <Seccion titulo="Pedidos terminados" ayuda="Cuando a un pedido solo le quedan accesorios, la app te propone confirmarlo como terminado.">
        <PedidosTerminados terminados={parte.pedidos_terminados} estacionId={estacionId} fecha={fecha} onCambio={() => void refrescar()} soloLectura={!puedeCargar} />
      </Seccion>

      {puedeCargar && (
        <Seccion titulo="Marcar un módulo a mano">
          <MarcarAMano
            estacionId={estacionId}
            fecha={fecha}
            onControlado={(e) => {
              void refrescar();
              if (e.resultado === "CONTROLADO" && e.avance?.proponer_terminar) setRevision(e.avance);
            }}
          />
        </Seccion>
      )}

      <Seccion titulo="Operarios y observaciones" ayuda={puedeCargar ? "Tocá a las personas que trabajaron hoy en Fin de línea. Se guarda solo." : undefined}>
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
                className={`inline-flex h-12 items-center gap-1.5 rounded-full border px-5 text-base font-medium transition ${
                  o.tildado ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
                } ${fijo ? "cursor-not-allowed opacity-90" : "active:scale-[0.98]"}`}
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

      <DialogoCancelar
        control={cancelando}
        onClose={() => setCancelando(null)}
        onHecho={() => {
          setCancelando(null);
          void refrescar();
        }}
      />
      <DialogoRevisionFinal
        avance={revision}
        estacionId={estacionId}
        fecha={fecha}
        onClose={() => setRevision(null)}
        onConfirmado={() => {
          setRevision(null);
          void refrescar();
        }}
      />
    </div>
  );
}
