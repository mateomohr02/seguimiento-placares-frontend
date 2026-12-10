"use client";

import { useEffect, useRef, useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { enc, llamar } from "../lib/cliente";
import type { PedidoBuscado } from "../types/calidad.types";

const ESPERA_MS = 250;

// Busca pedidos vigentes de la app por código o cliente (máx. 20) mientras se escribe, desde 2 caracteres, y deja elegir uno.
// `sinTerminados`: oculta los pedidos que ya figuran como terminados (diseño.md §23.21).
export function BuscadorPedido({ onElegir, accion = "Elegir", sinTerminados = false }: { onElegir: (p: PedidoBuscado) => unknown; accion?: string; sinTerminados?: boolean }) {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<PedidoBuscado[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0); // fuerza a repetir la búsqueda después de elegir
  const ultima = useRef(0);

  const texto = q.trim();
  useEffect(() => {
    if (texto.length < 2) return;
    const t = setTimeout(async () => {
      const id = ++ultima.current;
      setBuscando(true);
      const r = await llamar<PedidoBuscado[]>(`pedidos/buscar?q=${enc(texto)}${sinTerminados ? "&sin_terminados=1" : ""}`);
      if (id !== ultima.current) return; // llegó tarde: ya se escribió otra cosa
      setBuscando(false);
      setError(r.ok ? null : r.message);
      if (r.ok) setResultados(r.data);
    }, ESPERA_MS);
    return () => clearTimeout(t);
  }, [texto, sinTerminados, vuelta]);

  const corto = texto.length < 2;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="N° de pedido o cliente"
          aria-label="Buscar pedido"
          autoComplete="off"
          inputMode="search"
          className="h-12 pl-10 text-base"
        />
        {buscando && !corto && <LoadingDots className="absolute top-1/2 right-3 -translate-y-1/2" />}
      </div>
      {error && !corto && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {corto ? (
        <p className="text-sm text-muted-foreground">Escribí al menos 2 números o letras; la lista se va acotando sola.</p>
      ) : (
        resultados && (
          <ul aria-live="polite" className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
            {resultados.length === 0 && <li className="text-sm text-muted-foreground">No se encontró ningún pedido{sinTerminados ? " sin terminar" : ""}.</li>}
            {resultados.map((p) => (
              <li key={p.pedido_codigo} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{p.pedido_codigo}</span>
                  {p.cliente && <span className="text-muted-foreground"> · {p.cliente}</span>}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 px-4 text-base"
                  onClick={async () => {
                    await onElegir(p);
                    setVuelta((v) => v + 1);
                  }}
                >
                  {accion}
                </Button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
