"use client";

import { BoxesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { itemsCajones, manualValido, type EleccionCajones, type EleccionesCajones } from "../lib/cajones";
import type { OrdenPrevisualizada, TermoOrigen } from "../types/orden.types";

const OPCIONES: { origen: TermoOrigen; texto: string }[] = [
  { origen: "DESPIECE", texto: "Despiece" },
  { origen: "PARTIDA", texto: "Partida" },
  { origen: "MANUAL", texto: "Manual" },
];

// Aviso de cajones (diseño.md §24.4): módulos cuya partida dice otra cantidad que el despiece. NO bloquea la carga: sin elegir, vale el despiece.
export function AvisoCajones({ preview, elecciones, onElegir }: { preview: OrdenPrevisualizada; elecciones: EleccionesCajones; onElegir: (clave: string, e: EleccionCajones) => void }) {
  const pedidos = preview.pedidos.map((p) => ({ p, items: itemsCajones(p) })).filter((x) => x.items.length > 0);
  if (pedidos.length === 0) return null;
  return (
    <div role="status" className="flex flex-col gap-3 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      <div className="flex gap-2">
        <BoxesIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">La cantidad de cajones no coincide con la partida</p>
          <p className="mt-1">Los cajones salen del despiece. Revisá la partida de cada módulo (puede aclararlo en la observación) y, si hace falta, elegí otra cantidad. No es obligatorio: si no elegís nada, se usa el despiece.</p>
        </div>
      </div>
      {pedidos.map(({ p, items }) => (
        <section key={p.codigo_pedido} aria-label={`Cajones del pedido ${p.codigo_pedido}`} className="flex flex-col gap-2">
          <h3 className="font-medium">Pedido {p.codigo_pedido}{p.referencia ? ` — ${p.referencia}` : ""}</h3>
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const e = elecciones[item.clave] ?? { origen: "DESPIECE" as const, manual: "" };
              const manualMal = e.origen === "MANUAL" && manualValido(e) === null;
              return (
                <li key={item.clave} className="rounded-md border bg-background p-3">
                  <p className="font-medium">Módulo {item.modulo_id} — {item.descripcion}</p>
                  <p className="text-muted-foreground">Despiece: <strong className="text-foreground">{item.cajones_despiece}</strong> · Partida dice: <strong className="text-foreground">{item.cajones_partida}</strong></p>
                  {item.partida_texto && <p className="mt-1 max-h-40 overflow-y-auto rounded border bg-muted/40 p-2 whitespace-pre-line">{item.partida_texto}</p>}
                  <div role="radiogroup" aria-label={`Cajones del módulo ${item.modulo_id}`} className="mt-2 flex flex-wrap items-center gap-2">
                    {OPCIONES.map(({ origen, texto }) => (
                      <Button key={origen} type="button" role="radio" aria-checked={e.origen === origen} variant={e.origen === origen ? "default" : "outline"} className="min-h-11 min-w-24" onClick={() => onElegir(item.clave, { origen, manual: e.manual })}>
                        {texto}
                        {origen !== "MANUAL" && <span className="ml-1 opacity-80">({origen === "DESPIECE" ? item.cajones_despiece : item.cajones_partida})</span>}
                      </Button>
                    ))}
                    {e.origen === "MANUAL" && (
                      <Input type="number" inputMode="numeric" min={0} step={1} placeholder="Cantidad" aria-label={`Cantidad manual de cajones del módulo ${item.modulo_id}`} aria-invalid={manualMal} className="min-h-11 w-32" value={e.manual} onChange={(ev) => onElegir(item.clave, { origen: "MANUAL", manual: ev.target.value })} />
                    )}
                  </div>
                  {manualMal && <p className="mt-1 text-destructive">Ingresá un número entero, 0 o más; si no, se usa el despiece.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
