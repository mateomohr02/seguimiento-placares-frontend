"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsUpDownIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import type { Estacion, PedidoTermolaminado, PedidoVigente } from "../types/planilla.types";

// Selector de pedido de un registro: abre una lista con búsqueda (no se puede escribir un código libre).
// - «termolaminado» (registros Pedido): pedidos cargados en la app con piezas a termolaminar y cuántas quedan por cargar.
// - «vigentes» (registros Reproceso): cualquier pedido cargado en la app (se busca con 2 o más caracteres).

export type PedidoElegido = { codigo: string; referencia: string | null; tope: PedidoTermolaminado | null };

type Props = {
  modo: "termolaminado" | "vigentes";
  estacion: Estacion;
  /** Planilla ya guardada (el servidor excluye de «lo cargado» lo que ya tiene esta planilla); null si todavía no existe. */
  planillaId: string | null;
  valor: string;
  /** Texto de la referencia del pedido elegido (si se conoce). */
  referencia?: string | null;
  /** Piezas que ya se tipearon en esta planilla (fuera de este registro) para ese pedido: se descuentan de «Quedan». */
  tipeadas?: (codigo: string) => number;
  onElegir: (p: PedidoElegido) => void;
  /** Para el lector de pantalla y el título de la ventana. */
  etiqueta: string;
};

export function SelectorPedido({ modo, estacion, planillaId, valor, referencia, tipeadas, onElegir, etiqueta }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  // Búsqueda a la que corresponden los resultados que se ven (mientras no coincida con la actual, se está cargando).
  const [listoPara, setListoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [termo, setTermo] = useState<PedidoTermolaminado[]>([]);
  const [vigentes, setVigentes] = useState<PedidoVigente[]>([]);
  const pedido = useRef(0);
  const esTermo = modo === "termolaminado";
  const busca = q.trim();
  const faltaTexto = !esTermo && busca.length < 2;
  const cargando = !faltaTexto && listoPara !== busca;

  useEffect(() => {
    if (!abierto || faltaTexto) return;
    const n = ++pedido.current;
    const t = setTimeout(async () => {
      setError(null);
      try {
        const url = esTermo
          ? `/planillas-api/pedidos-termolaminado?${new URLSearchParams({ estacion, limite: "50", ...(busca ? { q: busca } : {}), ...(planillaId ? { planilla_id: planillaId } : {}) })}`
          : `/planillas-api/pedidos-vigentes?q=${encodeURIComponent(busca)}`;
        const res = await fetch(url);
        const body = (await res.json().catch(() => null)) as { data?: unknown; message?: string } | null;
        if (n !== pedido.current) return;
        if (!res.ok || !Array.isArray(body?.data)) {
          setError(body?.message ?? "No se pudo traer la lista de pedidos.");
          return;
        }
        if (esTermo) setTermo(body.data as PedidoTermolaminado[]);
        else setVigentes(body.data as PedidoVigente[]);
      } catch {
        if (n === pedido.current) setError("No se pudo comunicar con el servidor.");
      } finally {
        if (n === pedido.current) setListoPara(busca);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [abierto, busca, faltaTexto, esTermo, estacion, planillaId]);

  function elegir(p: PedidoElegido) {
    onElegir(p);
    setListoPara(null);
    setAbierto(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full justify-between px-3 text-left text-base font-medium"
        onClick={() => {
          setQ("");
          setListoPara(null);
          setAbierto(true);
        }}
        aria-label={valor ? `${etiqueta}: ${valor}. Tocá para cambiarlo` : `${etiqueta}: elegir`}
      >
        <span className="flex min-w-0 flex-col items-start leading-tight">
          <span className={`truncate ${valor ? "" : "font-normal text-muted-foreground"}`}>{valor || "Elegir pedido"}</span>
          {valor && referencia && <span className="max-w-full truncate text-xs font-normal text-muted-foreground">{referencia}</span>}
        </span>
        <ChevronsUpDownIcon className="size-4 shrink-0 opacity-60" aria-hidden />
      </Button>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{etiqueta}</DialogTitle>
            <DialogDescription>
              {esTermo
                ? "Elegí un pedido de la lista. Solo aparecen los pedidos cargados en la app con piezas a termolaminar."
                : "Buscá el pedido por su número (2 o más caracteres). Solo aparecen los pedidos cargados en la app."}
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value.toUpperCase())}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="Buscar pedido (ej. 26-02555)"
              aria-label="Buscar pedido"
              className="h-12 pl-9 text-base"
            />
          </div>
          <div className="flex max-h-[55vh] min-h-24 flex-col gap-2 overflow-y-auto" aria-live="polite">
            {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {faltaTexto && <p className="p-3 text-sm text-muted-foreground">Escribí al menos 2 caracteres para buscar.</p>}
            {!faltaTexto && cargando && (
              <div className="flex justify-center p-3">
                <LoadingDots />
              </div>
            )}
            {!faltaTexto && !cargando && !error && (esTermo ? termo.length === 0 : vigentes.length === 0) && (
              <p className="p-3 text-sm text-muted-foreground">
                {esTermo ? "No hay pedidos con piezas a termolaminar para cargar" : "No se encontró ningún pedido cargado en la app"}
                {busca ? ` que coincida con «${busca}»` : ""}. Si falta uno, pedí que carguen la orden.
              </p>
            )}
            {!faltaTexto &&
              esTermo &&
              termo.map((p) => {
                const quedan = Math.max(0, p.restante - (tipeadas?.(p.codigo_pedido) ?? 0));
                const sin = quedan <= 0 && p.codigo_pedido !== valor;
                return (
                  <button
                    key={p.codigo_pedido}
                    type="button"
                    disabled={sin}
                    onClick={() => elegir({ codigo: p.codigo_pedido, referencia: p.referencia, tope: p })}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-left transition hover:bg-muted active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="text-base font-semibold">{p.codigo_pedido}</span>
                      {p.referencia && <span className="truncate text-xs text-muted-foreground">{p.referencia}</span>}
                    </span>
                    <span className={`shrink-0 text-sm font-medium tabular-nums ${sin ? "text-destructive" : ""}`}>
                      {sin ? "No quedan" : `Quedan ${quedan} de ${p.total}`}
                    </span>
                  </button>
                );
              })}
            {!faltaTexto &&
              !esTermo &&
              vigentes.map((p) => (
                <button
                  key={p.codigo_pedido}
                  type="button"
                  onClick={() => elegir({ codigo: p.codigo_pedido, referencia: p.referencia, tope: null })}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-left transition hover:bg-muted active:scale-[0.99]"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-base font-semibold">{p.codigo_pedido}</span>
                    {p.referencia && <span className="truncate text-xs text-muted-foreground">{p.referencia}</span>}
                  </span>
                  {p.total_termolaminado !== null && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{p.total_termolaminado} a termolaminar</span>}
                </button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
