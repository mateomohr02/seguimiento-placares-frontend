import { notFound } from "next/navigation";
import { CambiarEstacion, EncabezadoPlanilla } from "@/components/encabezado-planilla";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeControlarArmado, puedeVerArmado } from "@/lib/auth/permisos";
import { hoyLocal } from "@/modules/planilla/lib/estaciones";
import { fechaParteValida } from "@/modules/calidad/lib/formato";
import type { ArmadoParteDTO } from "@/modules/armado/types/armado.types";
import { ParteArmado } from "@/modules/armado/components/parte-armado";

export default async function ParteArmadoPage({ params, searchParams }: { params: Promise<{ estacion: string }>; searchParams: Promise<{ fecha?: string }> }) {
  const { estacion } = await params;
  const sesion = await requireSesion();
  // Operarios de una estación con Armado (cargan) y quien ve Calidad (solo ve); el backend valida cada estación.
  if (!puedeVerArmado(sesion)) notFound();

  const hoy = hoyLocal();
  const pedida = (await searchParams).fecha;
  const fecha = fechaParteValida(pedida, hoy) ? pedida : hoy;

  let parte: ArmadoParteDTO;
  try {
    parte = await apiFetch<ArmadoParteDTO>(`/armado/partes/${encodeURIComponent(estacion)}/${fecha}`);
  } catch (e) {
    if (e instanceof ApiError && [400, 403, 404].includes(e.status ?? 0)) notFound();
    throw e;
  }

  const puedeElegir = !puedeControlarArmado(sesion) || sesion.rol === "admin" || sesion.estaciones.filter((e) => e.armado).length > 1;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6">
      <EncabezadoPlanilla titulo={`Parte Diario — ${parte.estacion.nombre}`} descripcion="Registro del día de Armado: se arma solo con lo escaneado. Operarios y observaciones se guardan solos.">
        {puedeElegir && <CambiarEstacion href="/armado/parte?elegir=1" />}
      </EncabezadoPlanilla>
      <ParteArmado key={`${estacion}-${fecha}`} inicial={parte} estacionId={estacion} hoy={hoy} />
    </main>
  );
}
