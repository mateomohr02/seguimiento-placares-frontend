import { notFound, redirect } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeControlarCalidad } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { ParteDTO } from "@/modules/calidad/types/calidad.types";
import { EscaneoVivo } from "@/modules/calidad/components/escaneo-vivo";

// Vista de escaneo en vivo (solo operarios de una estación con Fin de línea); el resto va al parte, que es de lectura.
export default async function EscanearCalidadPage({
  params,
  searchParams,
}: {
  params: Promise<{ estacionTrabajoId: string }>;
  searchParams: Promise<{ fecha?: string }>;
}) {
  const { estacionTrabajoId } = await params;
  const sesion = await requireSesion();
  const hoy = hoyLocal();
  const pedida = (await searchParams).fecha;
  const fecha = fechaParteValida(pedida, hoy) ? pedida : hoy;
  const ruta = (f: string) => `/calidad/${encodeURIComponent(estacionTrabajoId)}${f !== hoy ? `?fecha=${f}` : ""}`;
  if (!puedeControlarCalidad(sesion)) redirect(ruta(fecha));

  let parte: ParteDTO;
  try {
    parte = await apiFetch<ParteDTO>(`/calidad/partes/${encodeURIComponent(estacionTrabajoId)}/${fecha}`);
  } catch (e) {
    if (e instanceof ApiError && [400, 403, 404].includes(e.status ?? 0)) notFound();
    throw e;
  }
  if (parte.puede_cargar === false) redirect(ruta(fecha));

  const puedeElegir = sesion.rol === "admin" || sesion.estaciones.filter((e) => e.calidad).length > 1;
  return <EscaneoVivo key={`${estacionTrabajoId}-${fecha}`} estacionId={estacionTrabajoId} fecha={fecha} hoy={hoy} nombreEstacion={parte.estacion.nombre} puedeElegirEstacion={puedeElegir} />;
}
