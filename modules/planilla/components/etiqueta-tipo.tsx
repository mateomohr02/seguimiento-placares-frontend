import { ETIQUETA_TIPO, CLASE_TIPO } from "../lib/tipos-registro";
import type { TipoRegistro } from "../types/planilla.types";

/** Etiqueta de color con el tipo de un registro (Pedido, Reproceso, Reclamo, Muestras, Cantos o Anterior). */
export function EtiquetaTipo({ tipo, className = "" }: { tipo: TipoRegistro | null | undefined; className?: string }) {
  if (!tipo) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={`inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap ${CLASE_TIPO[tipo]} ${className}`}>
      {ETIQUETA_TIPO[tipo]}
    </span>
  );
}
