import { notFound } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede, puedeCargarReclamos } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { ParteDTO } from "@/modules/calidad/types/calidad.types";
import { ReclamosDia } from "@/modules/calidad/components/reclamos-dia";

// Reclamos (HT-…) de una estación y un día; siguen guardados en el parte del día de esa estación.
export default async function ReclamosCalidadPage({
  params,
  searchParams,
}: {
  params: Promise<{ estacionTrabajoId: string }>;
  searchParams: Promise<{ fecha?: string }>;
}) {
  const { estacionTrabajoId } = await params;
  const sesion = await requireSesion();
  if (!puedeCargarReclamos(sesion) && !puede(sesion, PERMISOS.CALIDAD_INDICADORES)) notFound();

  const hoy = hoyLocal();
  const pedida = (await searchParams).fecha;
  const fecha = fechaParteValida(pedida, hoy) ? pedida : hoy;

  let parte: ParteDTO;
  try {
    parte = await apiFetch<ParteDTO>(`/calidad/partes/${encodeURIComponent(estacionTrabajoId)}/${fecha}`);
  } catch (e) {
    if (e instanceof ApiError && [400, 403, 404].includes(e.status ?? 0)) notFound();
    throw e;
  }
  const puedeElegir = !puedeCargarReclamos(sesion) || sesion.rol === "admin" || sesion.estaciones.filter((e) => e.reclamos).length > 1;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6">
      <ReclamosDia key={`${estacionTrabajoId}-${fecha}`} inicial={parte} estacionId={estacionTrabajoId} hoy={hoy} puedeElegirEstacion={puedeElegir} />
    </main>
  );
}
