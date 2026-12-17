import { notFound } from "next/navigation";
import { CambiarEstacion, EncabezadoPlanilla } from "@/components/encabezado-planilla";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede, puedeControlarCalidad } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { ParteDTO } from "@/modules/calidad/types/calidad.types";
import { ParteCalidad } from "@/modules/calidad/components/parte-calidad";

export default async function ParteCalidadPage({
  params,
  searchParams,
}: {
  params: Promise<{ estacionTrabajoId: string }>;
  searchParams: Promise<{ fecha?: string }>;
}) {
  const { estacionTrabajoId } = await params;
  const sesion = await requireSesion();
  // Operarios de una estación con Fin de línea (cargan) y técnica/gerencia/admin (solo ven); el backend valida cada estación.
  if (!puedeControlarCalidad(sesion) && !puede(sesion, PERMISOS.CALIDAD_INDICADORES)) notFound();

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

  // ¿Hay otra estación entre la que elegir? Quien solo ve (técnica, gerencia, admin) puede ver todas; el operario, solo si tiene varias propias.
  const puedeElegir = !puedeControlarCalidad(sesion) || sesion.rol === "admin" || sesion.estaciones.filter((e) => e.calidad).length > 1;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6">
      <EncabezadoPlanilla titulo={`Parte Diario — ${parte.estacion.nombre}`} descripcion="Registro del día de Calidad: lo controlado, los pedidos terminados, los operarios y las observaciones.">
        {puedeElegir && <CambiarEstacion href="/calidad/parte?elegir=1" />}
      </EncabezadoPlanilla>
      <ParteCalidad key={`${estacionTrabajoId}-${fecha}`} inicial={parte} estacionId={estacionTrabajoId} hoy={hoy} />
    </main>
  );
}
