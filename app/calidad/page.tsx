import { notFound, redirect } from "next/navigation";
import { apiFetch } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeControlarCalidad, puedeVerCalidad } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { EstacionCalidad } from "@/modules/calidad/types/calidad.types";
import { ElegirEstacion } from "@/modules/calidad/components/elegir-estacion";

// Entrada de Calidad: quien puede cargar va a la vista de escaneo; el resto, al parte del día (solo lectura).
export default async function InicioCalidadPage({ searchParams }: { searchParams: Promise<{ fecha?: string; elegir?: string }> }) {
  const sesion = await requireSesion();
  const query = await searchParams;
  const fecha = fechaParteValida(query.fecha, hoyLocal()) ? query.fecha : undefined;
  if (!puedeControlarCalidad(sesion)) {
    if (puedeVerCalidad(sesion)) redirect(`/calidad/parte${fecha ? `?fecha=${fecha}` : ""}`);
    notFound();
  }

  const todas = await apiFetch<EstacionCalidad[]>("/calidad/estaciones?planilla=FIN_DE_LINEA");
  const estaciones = todas.filter((e) => e.puede_cargar !== false);
  const ruta = (id: string) => `/calidad/${encodeURIComponent(id)}/escanear${fecha ? `?fecha=${fecha}` : ""}`;
  if (estaciones.length === 1 && query.elegir !== "1") redirect(ruta(estaciones[0].id));

  return <ElegirEstacion titulo="Escanear — Fin de línea (Calidad)" planilla="Fin de línea (Calidad)" estaciones={estaciones} hrefDe={ruta} />;
}
