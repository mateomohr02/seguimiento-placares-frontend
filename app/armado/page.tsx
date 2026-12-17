import { notFound, redirect } from "next/navigation";
import { apiFetch } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeControlarArmado, puedeVerArmado } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import { ElegirEstacion } from "@/modules/calidad/components/elegir-estacion";
import type { EstacionArmado } from "@/modules/armado/types/armado.types";

// Entrada de Armado: quien puede cargar va a la vista de escaneo (directo si tiene una sola estación); el resto, al parte del día (solo lectura).
export default async function InicioArmadoPage({ searchParams }: { searchParams: Promise<{ fecha?: string; elegir?: string }> }) {
  const sesion = await requireSesion();
  const query = await searchParams;
  const fecha = fechaParteValida(query.fecha, hoyLocal()) ? query.fecha : undefined;
  if (!puedeControlarArmado(sesion)) {
    if (puedeVerArmado(sesion)) redirect(`/armado/parte${fecha ? `?fecha=${fecha}` : ""}`);
    notFound();
  }

  const estaciones = (await apiFetch<EstacionArmado[]>("/armado/estaciones")).filter((e) => e.puede_cargar !== false);
  const ruta = (id: string) => `/armado/${encodeURIComponent(id)}/escanear${fecha ? `?fecha=${fecha}` : ""}`;
  if (estaciones.length === 1 && query.elegir !== "1") redirect(ruta(estaciones[0].id));

  return <ElegirEstacion titulo="Escanear — Armado" planilla="Armado" estaciones={estaciones} hrefDe={ruta} />;
}
