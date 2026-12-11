"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2Icon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { formatoFechaHora } from "../lib/formato";
import { EstadoModulo } from "@/modules/modulo/components/estado-modulo";
import type { AvanceDTO } from "../types/calidad.types";
import { AccesoriosAgrupados, AvancePedido, Barra } from "./avance-pedido";

// Fondo de la vista de escaneo: el detalle del pedido del último escaneo (modulación con lo controlado marcado y accesorios agrupados).
export function DetallePedido({
  avance,
  ultimoIdEscena,
  puedeCargar,
  onRevisar,
}: {
  avance: AvanceDTO;
  ultimoIdEscena: number | null;
  puedeCargar: boolean;
  onRevisar: (a: AvanceDTO) => void;
}) {
  const ultima = useRef<HTMLLIElement>(null);
  const modulos = avance.modulos_lista?.filter((m) => !m.es_accesorio);
  useEffect(() => {
    ultima.current?.scrollIntoView({ block: "nearest" });
  }, [ultimoIdEscena, avance.pedido_codigo]);

  const terminado = avance.terminado && !avance.terminado.anulado_en ? avance.terminado : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-semibold">Pedido {avance.pedido_codigo}</h2>
          {avance.cliente && <p className="truncate text-base text-muted-foreground">{avance.cliente}</p>}
        </div>
        <div className="flex min-w-48 flex-col gap-1 lg:min-w-72">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-base font-medium">Módulos</span>
            <span className="text-4xl leading-none font-bold tabular-nums">
              {avance.modulos.controlados} de {avance.modulos.total}
            </span>
          </p>
          <Barra hecho={avance.modulos.controlados} total={avance.modulos.total} />
        </div>
      </div>

      {terminado && (
        <p className="flex shrink-0 items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm font-medium">
          <CheckCircle2Icon className="size-4 shrink-0" aria-hidden />
          Pedido terminado el {formatoFechaHora(terminado.confirmado_en)} (confirmó {terminado.confirmado_por}).
        </p>
      )}
      {avance.proponer_terminar && puedeCargar && (
        <Button type="button" className="h-12 w-fit shrink-0 px-5 text-base" onClick={() => onRevisar(avance)}>
          Revisar y confirmar pedido terminado
        </Button>
      )}

      {modulos ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <section aria-label="Modulación del pedido">
            <h3 className="pb-1 text-sm font-semibold text-muted-foreground uppercase">Modulación</h3>
            <ul className="flex flex-col gap-1">
              {modulos.map((m) => {
                const esUltimo = m.id_escena === ultimoIdEscena;
                return (
                  <li
                    key={m.modulo_id}
                    ref={esUltimo ? ultima : undefined}
                    className={cn(
                      "grid grid-cols-[3rem_1fr_auto] items-center gap-x-3 rounded-lg border px-3 py-2 text-base",
                      m.control ? "border-primary/40 bg-primary/10" : "bg-background",
                      esUltimo && "ring-2 ring-gold ring-offset-1",
                    )}
                  >
                    <span className="font-semibold tabular-nums">{m.id_escena}</span>
                    <span className="min-w-0">
                      <span className="block truncate" title={m.descripcion}>
                        {m.descripcion}
                      </span>
                      {m.tipo && <span className="block truncate text-xs text-muted-foreground">{m.tipo}</span>}
                    </span>
                    {m.control ? (
                      <EstadoModulo modulo={{ estado: "PENDIENTE", calidad: m.control }} />
                    ) : (
                      <span className="text-sm text-muted-foreground">Falta</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {avance.accesorios.total > 0 && (
            <section aria-label="Accesorios del pedido">
              <h3 className="pb-1 text-sm font-semibold text-muted-foreground uppercase">
                Accesorios · {avance.accesorios.controlados} de {avance.accesorios.total}
              </h3>
              <AccesoriosAgrupados grupos={avance.accesorios_grupos} />
            </section>
          )}
        </div>
      ) : (
        // Backend anterior al contrato nuevo: sin la modulación completa se muestra el resumen de siempre.
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AvancePedido avance={avance} />
        </div>
      )}
    </div>
  );
}
