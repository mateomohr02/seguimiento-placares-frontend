import { TERMO_ORIGEN_LABEL } from "@/modules/modulo/types/modulo.types";
import type { ModuloSinCorte } from "../types/pedido.types";

/** Lista simple de los módulos termolaminados que TeoWin no manda a cortar (suman al total del pedido). */
export function ModulosSinCorte({ modulos }: { modulos: ModuloSinCorte[] }) {
  if (modulos.length === 0) return null;
  return (
    <section id="sin-corte" className="flex scroll-mt-20 flex-col gap-2">
      <h2 className="text-lg font-semibold">Termolaminado sin piezas de corte</h2>
      <p className="text-sm text-muted-foreground">
        La partida los marca como termolaminado pero TeoWin no los manda a cortar. Suman al total del pedido.
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {modulos.map((m) => (
          <li key={m.id} className="rounded-md border px-3 py-2">
            <strong>Módulo {m.modulo_id}</strong> — {m.descripcion}
            <span className="text-muted-foreground">
              {" "}
              · partida: {m.termo_partida} · cantidad: <strong className="text-foreground">{m.termo_cantidad}</strong> (
              {TERMO_ORIGEN_LABEL[m.termo_origen]}) · resuelto por {m.termo_resuelto_por}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
