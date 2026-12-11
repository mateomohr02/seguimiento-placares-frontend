"use client";

import Link from "next/link";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ScanLineIcon,
  XCircleIcon,
} from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatoMedida } from "@/lib/numeros";
import type { Partida } from "@/modules/modulo/types/modulo.types";
import { clasificacionTexto } from "../lib/formato";
import type { ControlDTO, EscaneoDTO } from "../types/calidad.types";

export interface ErrorEscaneo {
  codigo: string;
  mensaje: string;
}

// Franja de color del resultado (sólida: el usuario pidió priorizar la lectura de la partida sobre el efecto vidrio).
const TONO = {
  nuevo: "border-emerald-600 bg-emerald-50 text-emerald-900",
  repetido: "border-amber-500 bg-amber-50 text-amber-900",
  error: "border-red-600 bg-red-50 text-red-900",
  cancelado: "border-slate-500 bg-slate-100 text-slate-900",
  vacio: "border-border bg-muted/40 text-foreground",
} as const;

const MARCO =
  "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border bg-card";
const FRANJA =
  "flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-l-8 px-4 py-2.5";

// Columna izquierda de Escanear: el módulo recién escaneado y su PARTIDA, grande y sin desplazamientos incómodos
// (la descripción se reparte en dos columnas en pantallas anchas). A la derecha va el pedido (DetallePedido).
export function PanelEscaneo({
  escaneo,
  error,
  puedeCargar,
  onCancelar,
}: {
  escaneo: EscaneoDTO | null;
  error: ErrorEscaneo | null;
  puedeCargar: boolean;
  onCancelar: (c: ControlDTO) => void;
}) {
  if (error) {
    return (
      <section aria-live="assertive" className={MARCO}>
        <div className={cn(FRANJA, "py-4", TONO.error)}>
          <XCircleIcon className="size-7 shrink-0" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold">No se pudo controlar</h2>
            <p className="text-base">{error.mensaje}</p>
            <p className="font-mono text-xs break-all opacity-80">
              Código leído: {error.codigo.replace(/\t/g, " ⇥ ")}
            </p>
          </div>
        </div>
      </section>
    );
  }
  if (!escaneo) {
    return (
      <section className={MARCO}>
        <div className={cn(FRANJA, "py-4", TONO.vacio)}>
          <ScanLineIcon className="size-7 shrink-0" aria-hidden />
          <div>
            <h2 className="text-xl font-semibold">Listo para escanear</h2>
            <p className="text-base text-muted-foreground">
              Apuntá el lector a la etiqueta de un módulo. Acá vas a ver el
              módulo y su partida; a la derecha, el pedido.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { control: c, partida, avance, resultado } = escaneo;
  const ya = resultado === "YA_CONTROLADO";
  const cancelado = c.cancelado_en !== null;
  const titulo = cancelado
    ? "Marca cancelada"
    : ya
      ? "Ya estaba controlado"
      : c.es_accesorio
        ? "Accesorio controlado"
        : "Módulo controlado";
  const Icono = ya || cancelado ? AlertTriangleIcon : CheckCircle2Icon;
  const tono = cancelado ? TONO.cancelado : ya ? TONO.repetido : TONO.nuevo;
  const pedidoId = c.en_app ? (c.pedido_id ?? avance?.pedido_id ?? null) : null;

  return (
    <section aria-live="polite" aria-label="Módulo escaneado" className={MARCO}>
      {/* Una sola franja compacta: deja casi todo el alto para la partida. */}
      <div className={cn(FRANJA, "py-2", tono)}>
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Icono className="size-5 shrink-0" aria-hidden /> {titulo}
        </h2>
        <span className="text-base font-semibold">
          {c.pedido_codigo} · Módulo {c.id_escena}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {!cancelado && puedeCargar && (
            <Button type="button" variant="outline" size="sm" className="h-9 bg-white" onClick={() => onCancelar(c)}>
              Cancelar
            </Button>
          )}
          {pedidoId && (
            <Link href={`/pedidos/${pedidoId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 bg-white")}>
              Ver pedido <ChevronRightIcon className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        {cancelado && <p className="basis-full text-sm">Motivo: {c.motivo_cancelacion}</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 text-sm empty:hidden">
          {!c.en_app && <Badge variant="destructive">No está cargado</Badge>}
          {c.es_accesorio && <Badge variant="secondary">Accesorio: no cuenta como módulo</Badge>}
        </div>
        {partida ? (
          <PartidaGrande partida={partida} clasificacion={clasificacionTexto(c)} />
        ) : (
          <p className="text-base">
            {c.descripcion}
            <span className="block text-sm text-muted-foreground">Este módulo no tiene partida cargada.</span>
          </p>
        )}
      </div>
    </section>
  );
}

/** Partida pensada para leerse de un vistazo en la PC de Calidad: medidas grandes arriba y el detalle en dos columnas. */
function PartidaGrande({ partida, clasificacion }: { partida: Partida; clasificacion: string }) {
  const lineas = partida.descripcion.split("\n");
  const titulo = partida.titulo ?? lineas[0];
  const detalle = (
    lineas[0].trim() === titulo.trim() ? lineas.slice(1) : lineas
  )
    .join("\n")
    .trim();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{clasificacion}</p>
          <p className="line-clamp-2 text-xl leading-tight font-semibold" title={titulo}>{titulo}</p>
          <p className="font-mono text-sm text-muted-foreground">
            {partida.referencia}
          </p>
        </div>
        <dl className="flex gap-5 text-center">
          {[
            ["Uds.", String(partida.unidades)],
            ["L", formatoMedida(partida.largo)],
            ["H", formatoMedida(partida.alto)],
            ["P", formatoMedida(partida.profundidad)],
          ].map(([e, v]) => (
            <div key={e}>
              <dt className="text-xs text-muted-foreground">{e}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {detalle && (
        <p className="border-t pt-3 text-base leading-snug whitespace-pre-line xl:columns-2 xl:gap-8">
          {detalle}
        </p>
      )}
    </div>
  );
}
