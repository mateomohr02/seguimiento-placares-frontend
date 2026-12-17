"use client";

import Link from "next/link";
import { AlertTriangleIcon, BoxesIcon, CheckCircle2Icon, FileTextIcon, InfoIcon, LayersIcon, RulerIcon, ScanEyeIcon, XCircleIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatoMedida } from "@/lib/numeros";
import type { ArmadoEscaneoDTO, ArmadoModuloDTO } from "../types/armado.types";

export interface ErrorEscaneoArmado {
  codigo: string;
  mensaje: string;
}

const TONO = {
  armado: "border-emerald-600 bg-emerald-50 text-emerald-900",
  repetido: "border-amber-500 bg-amber-50 text-amber-900",
  otro: "border-sky-600 bg-sky-50 text-sky-900",
  error: "border-red-600 bg-red-50 text-red-900",
  cancelado: "border-slate-500 bg-slate-100 text-slate-900",
} as const;
const FRANJA = "flex flex-wrap items-center gap-x-3 gap-y-2 border-l-8 px-4 py-3";

/** Botones grandes a la documentación del pedido (en la misma pestaña; al volver, el historial muestra lo escaneado). */
function BotonesDocumentacion({ modulo }: { modulo: ArmadoModuloDTO }) {
  const base = modulo.en_app && modulo.pedido_id ? `/pedidos/${modulo.pedido_id}` : null;
  const items = [
    { texto: "Planos", Icono: RulerIcon, href: base && `${base}#planos` },
    { texto: "Documentos", Icono: FileTextIcon, href: base && `${base}#documentacion` },
    { texto: "Escena 3D", Icono: ScanEyeIcon, href: base && `${base}#escenas` },
    { texto: "Piezas", Icono: LayersIcon, href: modulo.en_app && modulo.modulo_id ? `/modulos/${modulo.modulo_id}` : null },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(({ texto, Icono, href }) =>
        href ? (
          <Link key={texto} href={href} className={cn(buttonVariants({ variant: "outline" }), "h-20 flex-col gap-1 text-lg font-semibold")}>
            <Icono className="size-6" aria-hidden /> {texto}
          </Link>
        ) : (
          <Button key={texto} type="button" variant="outline" disabled className="h-20 flex-col gap-1 text-lg font-semibold">
            <Icono className="size-6" aria-hidden /> {texto}
          </Button>
        ),
      )}
    </div>
  );
}

/** Partida en grande: título y medidas, después `children` (cajones y botones, para que se vean sin bajar) y al final el detalle. */
function PartidaGrande({ modulo, children }: { modulo: ArmadoModuloDTO; children: React.ReactNode }) {
  const p = modulo.partida;
  if (!p) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-xl">
          {modulo.descripcion}
          <span className="block text-sm text-muted-foreground">Este módulo no tiene partida cargada.</span>
        </p>
        {children}
      </div>
    );
  }
  const lineas = p.descripcion.split("\n");
  const titulo = p.titulo ?? lineas[0];
  const detalle = (lineas[0].trim() === titulo.trim() ? lineas.slice(1) : lineas).join("\n").trim();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{p.referencia}</p>
          <p className="text-2xl leading-tight font-semibold">{titulo}</p>
        </div>
        <dl className="flex gap-4 text-center">
          {[["Uds.", String(p.unidades)], ["L", formatoMedida(p.largo)], ["H", formatoMedida(p.alto)], ["P", formatoMedida(p.profundidad)]].map(([e, v]) => (
            <div key={e}>
              <dt className="text-xs text-muted-foreground">{e}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {children}
      {detalle && <p className="border-t pt-3 text-lg leading-snug whitespace-pre-line">{detalle}</p>}
    </div>
  );
}

// Tarjeta grande del último módulo escaneado (diseño.md §24.6): resultado, partida, cajones, accesos a la documentación y cuántos van del pedido.
export function TarjetaModulo({ escaneo, error, puedeCargar, onCancelar }: { escaneo: ArmadoEscaneoDTO | null; error: ErrorEscaneoArmado | null; puedeCargar: boolean; onCancelar: () => void }) {
  if (error) {
    return (
      <section aria-live="assertive" className="overflow-hidden rounded-xl border bg-card">
        <div className={cn(FRANJA, TONO.error)}>
          <XCircleIcon className="size-8 shrink-0" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold">No se pudo registrar</h2>
            <p className="text-base">{error.mensaje}</p>
            <p className="font-mono text-xs break-all opacity-80">Código leído: {error.codigo.replace(/\t/g, " ⇥ ")}</p>
          </div>
        </div>
      </section>
    );
  }
  if (!escaneo) {
    return (
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className={cn(FRANJA, "border-border bg-muted/40")}>
          <ScanEyeIcon className="size-8 shrink-0" aria-hidden />
          <div>
            <h2 className="text-xl font-semibold">Listo para escanear</h2>
            <p className="text-base text-muted-foreground">Apuntá la cámara al QR de la etiqueta. Acá vas a ver el módulo, su partida y los botones a la documentación.</p>
          </div>
        </div>
      </section>
    );
  }

  const { modulo: m, registro: r, resultado, avance } = escaneo;
  const cancelado = r.cancelado_en !== null;
  const noSeArma = m.tipo_armado === "OTRO";
  const ya = resultado === "YA_ARMADO";
  const tono = cancelado ? TONO.cancelado : ya ? TONO.repetido : noSeArma ? TONO.otro : TONO.armado;
  const Icono = ya || cancelado ? AlertTriangleIcon : noSeArma ? InfoIcon : CheckCircle2Icon;
  const titulo = cancelado ? "Registro cancelado" : ya ? "YA ARMADO" : noSeArma ? "No se arma (Otros)" : "ARMADO";
  const avisoCajones = m.cajones_partida !== null && m.cajones_partida !== m.cajones;

  return (
    <section aria-live="polite" aria-label="Módulo escaneado" className="overflow-hidden rounded-xl border bg-card">
      <div className={cn(FRANJA, tono)}>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Icono className="size-7 shrink-0" aria-hidden /> {titulo}
        </h2>
        <span className="text-xl font-semibold">
          {m.pedido_codigo} · Módulo {m.id_escena}
        </span>
        {!cancelado && puedeCargar && (
          <Button type="button" variant="outline" className="ml-auto h-12 bg-white px-5 text-base" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        {cancelado && <p className="basis-full text-sm">Motivo: {r.motivo_cancelacion}</p>}
      </div>

      <div className="flex flex-col gap-4 p-4">
        {!m.en_app && <Badge variant="destructive" className="h-7 px-3 text-sm">No se encuentra en la app</Badge>}
        <PartidaGrande modulo={m}>
          {m.cajones !== null && m.cajones > 0 && (
            <p className="flex items-center gap-2 text-xl font-semibold">
              <BoxesIcon className="size-6 shrink-0" aria-hidden /> {m.cajones} {m.cajones === 1 ? "cajón" : "cajones"}
            </p>
          )}
          {avisoCajones && (
            <p role="alert" className="flex items-center gap-2 rounded-md border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-base font-medium">
              <AlertTriangleIcon className="size-5 shrink-0" aria-hidden />
              La partida dice {m.cajones_partida} {m.cajones_partida === 1 ? "cajón" : "cajones"} y el despiece {m.cajones ?? 0}: revisá la partida.
            </p>
          )}
          <BotonesDocumentacion modulo={m} />
        </PartidaGrande>
        {avance?.en_app && (
          <p className="flex flex-wrap items-center gap-x-3 border-t pt-3 text-lg">
            <span><span className="font-bold tabular-nums">{avance.modulos.armados} de {avance.modulos.total}</span> módulos armados</span>
            {avance.pedido_id && <Link href={`/pedidos/${avance.pedido_id}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Ver pedido</Link>}
          </p>
        )}
      </div>
    </section>
  );
}
