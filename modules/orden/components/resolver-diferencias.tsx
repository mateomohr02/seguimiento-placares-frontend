"use client";

import { TriangleAlertIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cantidadElegida,
  itemsAResolver,
  totalPedido,
  type Eleccion,
  type Elecciones,
  type ItemResolver,
} from "../lib/resoluciones";
import type { OrdenPrevisualizada, TermoOrigen } from "../types/orden.types";

const OPCIONES: { origen: TermoOrigen; texto: string }[] = [
  { origen: "DESPIECE", texto: "Despiece" },
  { origen: "PARTIDA", texto: "Partida" },
  { origen: "MANUAL", texto: "Manual" },
];

function FilaDiferencia({
  item,
  eleccion,
  pendiente,
  onChange,
}: {
  item: ItemResolver;
  eleccion: Eleccion | undefined;
  pendiente: boolean;
  onChange: (e: Eleccion) => void;
}) {
  const manualInvalido =
    eleccion?.origen === "MANUAL" && eleccion.manual.trim() !== "" && cantidadElegida(item, eleccion) === null;
  return (
    <li className={cn("rounded-md border p-3", pendiente && "border-destructive bg-destructive/5")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-medium">
          Módulo {item.modulo_id} — {item.descripcion}
        </p>
        <p className="text-sm text-muted-foreground">
          Despiece: <strong className="text-foreground">{item.termo_despiece}</strong> · Partida:{" "}
          <strong className="text-foreground">{item.termo_partida}</strong>
        </p>
      </div>
      {item.oculto3d ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Artículo oculto en 3D: TeoWin no lo despieza ni lo manda a cortar.
        </p>
      ) : (
        item.sinPiezas && (
          <p className="mt-1 text-sm text-muted-foreground">
            Sin piezas de corte: la partida lo marca como termolaminado pero TeoWin no lo manda a cortar.
          </p>
        )
      )}
      {pendiente && <p className="mt-1 text-sm font-medium text-destructive">Falta resolver este módulo.</p>}

      <div
        role="radiogroup"
        aria-label={`Cantidad del módulo ${item.modulo_id}`}
        className="mt-2 flex flex-wrap items-center gap-2"
      >
        {OPCIONES.map(({ origen, texto }) => {
          const activa = eleccion?.origen === origen;
          return (
            <Button
              key={origen}
              type="button"
              role="radio"
              aria-checked={activa}
              variant={activa ? "default" : "outline"}
              className="min-h-11 min-w-24"
              onClick={() => onChange({ origen, manual: eleccion?.manual ?? "" })}
            >
              {texto}
              {origen !== "MANUAL" && (
                <span className="ml-1 opacity-80">({origen === "DESPIECE" ? item.termo_despiece : item.termo_partida})</span>
              )}
            </Button>
          );
        })}
        {eleccion?.origen === "MANUAL" && (
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            autoFocus
            placeholder="Cantidad"
            aria-label={`Cantidad manual del módulo ${item.modulo_id}`}
            aria-invalid={manualInvalido}
            className="min-h-11 w-32"
            value={eleccion.manual}
            onChange={(e) => onChange({ origen: "MANUAL", manual: e.target.value })}
          />
        )}
      </div>
      {manualInvalido && <p className="mt-1 text-sm text-destructive">Ingresá un número entero, 0 o más.</p>}
    </li>
  );
}

// Lista por pedido de los módulos con diferencia, para elegir de dónde sale la cantidad de termolaminado.
export function ResolverDiferencias({
  preview,
  elecciones,
  pendientes,
  onElegir,
}: {
  preview: OrdenPrevisualizada;
  elecciones: Elecciones;
  /** Claves de los módulos que el backend marcó como sin resolver. */
  pendientes: Set<string>;
  onElegir: (clave: string, eleccion: Eleccion) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div role="alert" className="flex gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">El despiece no coincide con la partida</p>
          <p className="mt-1">
            Elegí para cada módulo cuántas piezas de termolaminado van. Una vez cargada la orden, el total queda fijo: solo
            se puede cambiar eliminando la orden y volviéndola a cargar.
          </p>
        </div>
      </div>

      {preview.pedidos.map((pedido) => {
        const items = itemsAResolver(pedido);
        if (items.length === 0) return null;
        const total = totalPedido(pedido, elecciones);
        const faltan = items.some((i) => cantidadElegida(i, elecciones[i.clave]) === null);
        return (
          <section key={pedido.codigo_pedido} aria-label={`Pedido ${pedido.codigo_pedido}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Pedido {pedido.codigo_pedido}
                {pedido.referencia ? ` — ${pedido.referencia}` : ""}
              </h3>
              <p className="text-sm" aria-live="polite">
                Total termolaminado del pedido: <strong>{total}</strong>
                {faltan && <span className="text-muted-foreground"> (falta resolver)</span>}
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <FilaDiferencia
                  key={item.clave}
                  item={item}
                  eleccion={elecciones[item.clave]}
                  pendiente={pendientes.has(item.clave)}
                  onChange={(e) => onElegir(item.clave, e)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
