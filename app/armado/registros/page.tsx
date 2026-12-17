import { notFound } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { requireSesion } from "@/lib/auth/sesion";
import { puedeVerArmado } from "@/lib/auth/permisos";
import { fechaCorta, hoyLocal } from "@/modules/planilla/lib/estaciones";
import { FiltrosFecha, rangoPorDefecto } from "@/modules/planilla/components/filtros-fecha";
import { RegistrosArmado, type RegistroListado } from "@/modules/armado/components/registros-armado";

// Registros de Armado por día. El operario ve los de sus estaciones; admin, técnica y gerencia, todos.
export default async function RegistrosArmadoPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const sesion = await requireSesion();
  if (!puedeVerArmado(sesion)) notFound();

  const f = await searchParams;
  const { desde, hasta } = rangoPorDefecto(hoyLocal(), f.desde, f.hasta);
  let registros: RegistroListado[] | null = null;
  let error: string | null = null;
  try {
    registros = await apiFetch<RegistroListado[]>(`/armado/registros?desde=${desde}&hasta=${hasta}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) error = e.message; // rango inválido o de más de 400 días
    else throw e;
  }

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-col gap-5 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">Registros — Armado</h1>
        <p className="text-sm text-muted-foreground">
          Cada escaneo, reproceso, reclamo y registro «Otro», día por día, del {fechaCorta(desde)} al {fechaCorta(hasta)} (también los cancelados). Filtrá con el ícono del embudo.
        </p>
      </div>
      <FiltrosFecha action="/armado/registros" desde={desde} hasta={hasta} />
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      {registros && <RegistrosArmado key={`${desde}-${hasta}`} registros={registros} />}
    </main>
  );
}
