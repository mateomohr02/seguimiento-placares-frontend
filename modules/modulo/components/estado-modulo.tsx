import { EstadoBadge } from "@/components/estado-badge";
import { colorDe, textoSobre } from "@/modules/planificacion/lib/colores";
import type { Modulo } from "@/modules/modulo/types/modulo.types";

/** Estado del módulo: Calidad, si no Armado, si no el de corte (diseño.md §23.12, §24.8). */
export function EstadoModulo({ modulo }: { modulo: Pick<Modulo, "estado" | "calidad" | "armado"> }) {
  const etapa = modulo.calidad ?? modulo.armado;
  if (!etapa) return <EstadoBadge estado={modulo.estado} />;
  const fondo = colorDe(etapa.color);
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fondo, color: textoSobre(fondo) }}>
      {etapa.estado}
    </span>
  );
}
