import { CheckCircle2Icon } from "lucide-react";
import { formatoMedida } from "@/lib/numeros";
import { formatoFechaHora, formatoHora, plural } from "../lib/formato";
import type { AccesorioGrupoDTO, AvanceDTO } from "../types/calidad.types";

export function Barra({ hecho, total }: { hecho: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((hecho / total) * 100)) : 0;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hecho}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--chart-1)" }} />
    </div>
  );
}

/** Accesorios iguales (misma descripción y medidas) en una fila con «controlados de total». */
export function AccesoriosAgrupados({ grupos }: { grupos: AccesorioGrupoDTO[] | undefined }) {
  if (!grupos || grupos.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {grupos.map((g) => {
        const medidas = [g.largo, g.alto, g.profundidad].some((m) => m != null) ? `${formatoMedida(g.largo)} × ${formatoMedida(g.alto)} × ${formatoMedida(g.profundidad)}` : null;
        const completo = g.controlados >= g.total;
        return (
          <li key={`${g.descripcion}|${g.largo}|${g.alto}|${g.profundidad}`} className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate" title={g.descripcion}>
              {g.descripcion}
              {medidas && <span className="text-xs text-muted-foreground"> · {medidas}</span>}
            </span>
            <span className={`shrink-0 font-medium tabular-nums ${completo ? "" : "text-muted-foreground"}`} title={`IDs: ${g.ids_escena.join(", ")}`}>
              {g.controlados} de {g.total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Avance de un pedido en Fin de línea: módulos controlados, accesorios, por tipo y lo que falta. */
export function AvancePedido({ avance }: { avance: AvanceDTO }) {
  const pendientesModulos = avance.pendientes.filter((p) => !p.es_accesorio);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">Módulos controlados</span>
          <span className="text-lg font-semibold tabular-nums">
            {avance.modulos.controlados} de {avance.modulos.total}
          </span>
        </div>
        <Barra hecho={avance.modulos.controlados} total={avance.modulos.total} />
        <p className="text-sm text-muted-foreground">
          Accesorios (no son módulos): {avance.accesorios.controlados} de {avance.accesorios.total}
        </p>
        <AccesoriosAgrupados grupos={avance.accesorios_grupos} />
      </div>

      {avance.por_tipo.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {avance.por_tipo.map((t) => (
            <li key={t.tipo ?? "sin-tipo"} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
              <span>{t.tipo ?? "Sin tipo"}</span>
              <span className="tabular-nums">
                {t.controlados} de {t.total}
                {t.ultimo_control && <span className="text-muted-foreground"> · último {formatoHora(t.ultimo_control)}</span>}
              </span>
              <span className="col-span-2">
                <Barra hecho={t.controlados} total={t.total} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {avance.pendientes.length > 0 && (
        <details className="rounded-lg border px-3 py-2 text-sm" open={pendientesModulos.length > 0 && pendientesModulos.length <= 6}>
          <summary className="cursor-pointer font-medium">
            Falta controlar: {plural(pendientesModulos.length, "módulo", "módulos")}
            {avance.pendientes.length > pendientesModulos.length && ` y ${plural(avance.pendientes.length - pendientesModulos.length, "accesorio", "accesorios")}`}
          </summary>
          <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
            {avance.pendientes.map((p) => (
              <li key={p.modulo_id} className="flex gap-2">
                <span className="w-12 shrink-0 font-medium tabular-nums">{p.id_escena}</span>
                <span className="min-w-0 flex-1 truncate">{p.descripcion}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{p.es_accesorio ? "Accesorio" : (p.tipo ?? "")}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {avance.terminado && !avance.terminado.anulado_en && (
        <p className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm font-medium">
          <CheckCircle2Icon className="size-4 shrink-0" aria-hidden />
          Pedido terminado el {formatoFechaHora(avance.terminado.confirmado_en)} (confirmó {avance.terminado.confirmado_por}).
        </p>
      )}
    </div>
  );
}
