import { notFound, redirect } from "next/navigation";
import { apiFetch } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede, puedeControlarCalidad } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { EstacionCalidad } from "@/modules/calidad/types/calidad.types";
import { ElegirEstacion } from "@/modules/calidad/components/elegir-estacion";

// Entrada al parte del día: una sola estación entra directo; si no, se elige.
export default async function EntradaParteCalidadPage({ searchParams }: { searchParams: Promise<{ fecha?: string; elegir?: string }> }) {
  const sesion = await requireSesion();
  if (!puedeControlarCalidad(sesion) && !puede(sesion, PERMISOS.CALIDAD_INDICADORES)) notFound();
  const query = await searchParams;
  const fecha = fechaParteValida(query.fecha, hoyLocal()) ? query.fecha : undefined;
  const estaciones = await apiFetch<EstacionCalidad[]>("/calidad/estaciones?planilla=FIN_DE_LINEA");
  const ruta = (id: string) => `/calidad/${encodeURIComponent(id)}${fecha ? `?fecha=${fecha}` : ""}`;
  if (estaciones.length === 1 && query.elegir !== "1") redirect(ruta(estaciones[0].id));
  return <ElegirEstacion titulo="Parte Diario — Fin de línea" planilla="Fin de línea (Calidad)" estaciones={estaciones} hrefDe={ruta} />;
}
