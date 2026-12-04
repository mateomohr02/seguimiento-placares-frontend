import { CheckCircle2Icon, CircleHelpIcon, ClockIcon } from "lucide-react";
import type { ResumenEstacion, ResumenPedido } from "../types/planilla.types";

export const AYUDA_SIN_TOTAL = "El pedido no está cargado en la app o no tiene piezas a termolaminar.";

/** Estado del pedido: Completo, En proceso o Sin total. */
export function EstadoPedido({ p }: { p: Pick<ResumenPedido, "total" | "completo"> }) {
  if (p.total === null)
    return (
      <span className="inline-flex items-center gap-1 text-sm text-muted-foreground" title={AYUDA_SIN_TOTAL}>
        <CircleHelpIcon className="size-4" aria-hidden /> Sin total
      </span>
    );
  return p.completo ? (
    <span className="inline-flex items-center gap-1 text-sm">
      <CheckCircle2Icon className="size-4" aria-hidden /> Completo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <ClockIcon className="size-4" aria-hidden /> En proceso
    </span>
  );
}

/** «cargado de total» y «faltan N» (o «completo») de una planilla; sin total, solo lo cargado. */
export function CargadoDeTotal({ e, total }: { e: ResumenEstacion; total: number | null }) {
  if (total === null) return <span>{e.cargado}</span>;
  return (
    <span className="flex flex-col items-end">
      <span>
        {e.cargado} de {total}
      </span>
      <span className="text-xs text-muted-foreground">{e.faltan === 0 ? "completo" : `faltan ${e.faltan}`}</span>
    </span>
  );
}
