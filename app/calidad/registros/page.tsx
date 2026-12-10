import { notFound } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeVerCalidad } from "@/lib/auth/permisos";
import { fechaCorta, hoyLocal } from "@/modules/planilla/lib/estaciones";
import { FiltrosFecha, rangoPorDefecto } from "@/modules/planilla/components/filtros-fecha";
import { RegistrosCalidad } from "@/modules/calidad/components/registros-calidad";
import type { RegistrosCalidadDTO } from "@/modules/calidad/types/calidad.types";

// Registros de Calidad por día (diseño.md §23.17). El operario ve los de sus estaciones; admin, técnica y gerencia, todos.
export default async function RegistrosCalidadPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const sesion = await requireSesion();
  if (!puedeVerCalidad(sesion)) notFound();

  const f = await searchParams;
  const { desde, hasta } = rangoPorDefecto(hoyLocal(), f.desde, f.hasta);
  let datos: RegistrosCalidadDTO | null = null;
  let error: string | null = null;
  try {
    datos = await apiFetch<RegistrosCalidadDTO>(`/calidad/registros?desde=${desde}&hasta=${hasta}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) error = e.message; // rango inválido o de más de 400 días
    else throw e;
  }

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-col gap-5 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">Registros — Calidad</h1>
        <p className="text-sm text-muted-foreground">
          Cada módulo marcado en Fin de línea, día por día, del {fechaCorta(desde)} al {fechaCorta(hasta)} (también los cancelados). Filtrá con el ícono del embudo.
        </p>
      </div>
      <FiltrosFecha action="/calidad/registros" desde={desde} hasta={hasta} />
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      {datos && <RegistrosCalidad key={`${desde}-${hasta}`} registros={datos.registros} />}
    </main>
  );
}
