import { EstadoBadge } from "@/components/estado-badge";
import { colorDe, textoSobre } from "@/modules/planificacion/lib/colores";
import type { Modulo } from "@/modules/modulo/types/modulo.types";

/** Estado del módulo: el de corte, o el de la estación de Calidad que lo controló (diseño.md §23.12). */
export function EstadoModulo({ modulo }: { modulo: Pick<Modulo, "estado" | "calidad"> }) {
  if (!modulo.calidad) return <EstadoBadge estado={modulo.estado} />;
  const fondo = colorDe(modulo.calidad.color);
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fondo, color: textoSobre(fondo) }}>
      {modulo.calidad.estado}
    </span>
  );
}
