import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import type { EstacionCalidad } from "../types/calidad.types";

// Pantalla de entrada cuando hay que elegir la estación (o avisar que no hay ninguna).
export function ElegirEstacion({ titulo, planilla, estaciones, hrefDe }: { titulo: string; planilla: string; estaciones: EstacionCalidad[]; hrefDe: (id: string) => string }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{titulo}</h1>
        <p className="text-sm text-muted-foreground">
          {estaciones.length > 0 ? "Elegí la estación de trabajo en la que estás." : `No hay ninguna estación de trabajo con «${planilla}» para vos.`}
        </p>
      </div>
      {estaciones.length === 0 ? (
        <p className="rounded-lg border border-gold/50 bg-gold/10 p-4 text-sm">
          Pedile a técnica que tilde «{planilla}» en una estación (Termolaminado &gt; Configurar) y te asigne a ella.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {estaciones.map((e) => (
            <li key={e.id}>
              <Link href={hrefDe(e.id)} className="flex min-h-14 items-center justify-between gap-3 rounded-lg border px-4 py-3 text-base font-medium transition hover:bg-muted active:scale-[0.99]">
                {e.nombre}
                <ChevronRightIcon className="size-5 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
