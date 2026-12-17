import { notFound, redirect } from "next/navigation";
import { apiFetch } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeVerArmado } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import { ElegirEstacion } from "@/modules/calidad/components/elegir-estacion";
import type { EstacionArmado } from "@/modules/armado/types/armado.types";

// Entrada al parte del día: una sola estación entra directo; si no, se elige.
export default async function EntradaParteArmadoPage({ searchParams }: { searchParams: Promise<{ fecha?: string; elegir?: string }> }) {
  const sesion = await requireSesion();
  if (!puedeVerArmado(sesion)) notFound();
  const query = await searchParams;
  const fecha = fechaParteValida(query.fecha, hoyLocal()) ? query.fecha : undefined;
  const estaciones = await apiFetch<EstacionArmado[]>("/armado/estaciones");
  const ruta = (id: string) => `/armado/${encodeURIComponent(id)}${fecha ? `?fecha=${fecha}` : ""}`;
  if (estaciones.length === 1 && query.elegir !== "1") redirect(ruta(estaciones[0].id));
  return <ElegirEstacion titulo="Parte Diario — Armado" planilla="Armado" estaciones={estaciones} hrefDe={ruta} />;
}
