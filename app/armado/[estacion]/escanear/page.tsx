import { notFound, redirect } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeControlarArmado } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { ArmadoParteDTO } from "@/modules/armado/types/armado.types";
import { EscaneoArmado } from "@/modules/armado/components/escaneo-armado";

// Vista de escaneo (solo operarios de una estación con Armado); el resto va al parte, que es de lectura.
export default async function EscanearArmadoPage({ params, searchParams }: { params: Promise<{ estacion: string }>; searchParams: Promise<{ fecha?: string }> }) {
  const { estacion } = await params;
  const sesion = await requireSesion();
  const hoy = hoyLocal();
  const pedida = (await searchParams).fecha;
  const fecha = fechaParteValida(pedida, hoy) ? pedida : hoy;
  const ruta = (f: string) => `/armado/${encodeURIComponent(estacion)}${f !== hoy ? `?fecha=${f}` : ""}`;
  if (!puedeControlarArmado(sesion)) redirect(ruta(fecha));

  let parte: ArmadoParteDTO;
  try {
    parte = await apiFetch<ArmadoParteDTO>(`/armado/partes/${encodeURIComponent(estacion)}/${fecha}`);
  } catch (e) {
    if (e instanceof ApiError && [400, 403, 404].includes(e.status ?? 0)) notFound();
    throw e;
  }
  if (parte.puede_cargar === false) redirect(ruta(fecha));

  const puedeElegir = sesion.rol === "admin" || sesion.estaciones.filter((e) => e.armado).length > 1;
  return <EscaneoArmado key={`${estacion}-${fecha}`} estacionId={estacion} fecha={fecha} hoy={hoy} nombreEstacion={parte.estacion.nombre} puedeElegirEstacion={puedeElegir} />;
}
