import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "cn";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { FiltrosFecha, rangoPorDefecto } from "@/modules/planilla/components/filtros-fecha";
import { PestanasIndicadores } from "@/components/pestanas-indicadores";
import { atajosFecha } from "@/modules/calidad/lib/indicadores";
import { IndicadoresArmado } from "@/modules/armado/components/indicadores-armado";
import type { ArmadoIndicadoresDTO } from "@/modules/armado/types/armado.types";

// Pestaña «Armado» de Indicadores (Calidad sigue siendo la principal, en /indicadores).
export default async function IndicadoresArmadoPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const sesion = await requireSesion();
  if (!puede(sesion, PERMISOS.CALIDAD_INDICADORES)) notFound();

  const hoy = hoyLocal();
  const f = await searchParams;
  const { desde, hasta } = rangoPorDefecto(hoy, f.desde, f.hasta);
  let datos: ArmadoIndicadoresDTO | null = null;
  let error: string | null = null;
  try {
    datos = await apiFetch<ArmadoIndicadoresDTO>(`/armado/indicadores?desde=${desde}&hasta=${hasta}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) error = e.message; // rango inválido o de más de 400 días
    else throw e;
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6">
      <PestanasIndicadores sesion={sesion} actual="armado" desde={desde} hasta={hasta} />
      <div>
        <h1 className="text-xl font-semibold">Indicadores — Armado</h1>
        <p className="text-sm text-muted-foreground">Módulos y cajones armados, reprocesos y reclamos (rango máximo: 400 días).</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <nav aria-label="Atajos de período" className="flex flex-wrap gap-1.5">
          {atajosFecha(hoy).map((a) => {
            const activo = a.desde === desde && a.hasta === hasta;
            return (
              <Link
                key={a.id}
                href={`/indicadores/armado?desde=${a.desde}&hasta=${a.hasta}`}
                aria-current={activo ? "true" : undefined}
                className={cn("inline-flex h-11 items-center rounded-full border px-3 text-sm font-medium", activo ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
              >
                {a.etiqueta}
              </Link>
            );
          })}
        </nav>
        <FiltrosFecha action="/indicadores/armado" desde={desde} hasta={hasta} compacto />
      </div>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      {datos && <IndicadoresArmado key={`${desde}-${hasta}`} datos={datos} />}
    </main>
  );
}
