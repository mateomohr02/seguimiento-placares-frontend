import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { cn } from "cn";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { FiltrosFecha, rangoPorDefecto } from "@/modules/planilla/components/filtros-fecha";
import { PestanasIndicadores } from "@/components/pestanas-indicadores";
import { IndicadoresCalidad } from "@/modules/calidad/components/indicadores-calidad";
import { atajosFecha, periodoAnterior } from "@/modules/calidad/lib/indicadores";
import type { IndicadoresDTO } from "@/modules/calidad/types/calidad.types";

// Vista única de indicadores (por defecto, Calidad: lo terminado); las demás estaciones, en las pestañas.
export default async function IndicadoresPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const sesion = await requireSesion();
  const f = await searchParams;
  if (!puede(sesion, PERMISOS.CALIDAD_INDICADORES)) {
    if (puede(sesion, PERMISOS.PLANILLAS_INDICADORES)) redirect("/planillas/indicadores");
    notFound();
  }

  const hoy = hoyLocal();
  const { desde, hasta } = rangoPorDefecto(hoy, f.desde, f.hasta);
  let datos: IndicadoresDTO | null = null;
  let anterior: IndicadoresDTO | null = null;
  let error: string | null = null;
  try {
    // Las dos llamadas en paralelo; el período anterior es de igual duración. Si falla solo esa, se muestra sin comparar (anterior = null).
    const pa = periodoAnterior(desde, hasta);
    [datos, anterior] = await Promise.all([
      apiFetch<IndicadoresDTO>(`/calidad/indicadores?desde=${desde}&hasta=${hasta}`),
      apiFetch<IndicadoresDTO>(`/calidad/indicadores?desde=${pa.desde}&hasta=${pa.hasta}`).catch((e) => {
        if (e instanceof ApiError) return null;
        throw e;
      }),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) error = e.message; // rango inválido o de más de 400 días
    else throw e;
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6">
      <PestanasIndicadores sesion={sesion} actual="calidad" desde={desde} hasta={hasta} />
      <div>
        <h1 className="text-xl font-semibold">Indicadores — Calidad (terminados)</h1>
        <p className="text-sm text-muted-foreground">Módulos controlados por Calidad (rango máximo: 400 días).</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <nav aria-label="Atajos de período" className="flex flex-wrap gap-1.5">
          {atajosFecha(hoy).map((a) => {
            const activo = a.desde === desde && a.hasta === hasta;
            return (
              <Link
                key={a.id}
                href={`/indicadores?desde=${a.desde}&hasta=${a.hasta}`}
                aria-current={activo ? "true" : undefined}
                className={cn("inline-flex h-9 items-center rounded-full border px-3 text-sm font-medium", activo ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
              >
                {a.etiqueta}
              </Link>
            );
          })}
        </nav>
        <FiltrosFecha action="/indicadores" desde={desde} hasta={hasta} compacto />
      </div>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      {datos && <IndicadoresCalidad key={`${desde}-${hasta}`} datos={datos} anterior={anterior} />}
    </main>
  );
}
