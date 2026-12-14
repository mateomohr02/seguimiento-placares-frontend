import { InfoIcon } from "lucide-react";
import type { ModuloOculto3D } from "../types/orden.types";

// Informativo: módulos que TeoWin no despieza (artículos ocultos en 3D). Ver diseño.md §21.13.
export function AvisoModulosOcultos({ modulos }: { modulos: ModuloOculto3D[] }) {
  if (modulos.length === 0) return null;
  // La lista ya viene ordenada por pedido y módulo.
  const porPedido = new Map<string, ModuloOculto3D[]>();
  for (const m of modulos) porPedido.set(m.pedido, [...(porPedido.get(m.pedido) ?? []), m]);
  return (
    <div role="status" className="flex gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex flex-col gap-2">
        <p className="font-semibold">Módulos que TeoWin no corta</p>
        <p>
          Estos módulos son artículos ocultos en 3D: TeoWin no los despieza ni los manda a cortar. Revisá si se cortan por
          fuera.
        </p>
        {[...porPedido].map(([pedido, items]) => (
          <section key={pedido} aria-label={`Pedido ${pedido}`}>
            <h3 className="font-medium">Pedido {pedido}</h3>
            <ul className="list-inside list-disc">
              {items.map((m) => (
                <li key={m.modulo_id}>
                  Módulo {m.modulo_id} — {m.descripcion} ({m.articulo})
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
