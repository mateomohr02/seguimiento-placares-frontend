import Link from "next/link";
import { cn } from "cn";

/** Clase de los enlaces del encabezado (Ver el Parte Diario, Historial…): mismo alto táctil en todas las planillas. */
export const ENLACE_ENCABEZADO = "inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4";

/** «Cambiar de estación», igual en todas las planillas. */
export function CambiarEstacion({ href }: { href: string }) {
  return (
    <Link href={href} className={cn(ENLACE_ENCABEZADO, "font-normal text-muted-foreground")}>
      Cambiar de estación
    </Link>
  );
}

/** Encabezado común de las planillas (Termolaminado, Calidad, Armado): título «Pantalla — estación», descripción opcional y enlaces a la derecha. */
export function EncabezadoPlanilla({ titulo, descripcion, children }: { titulo: React.ReactNode; descripcion?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold">{titulo}</h1>
        {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-x-4 text-sm">{children}</div>}
    </div>
  );
}
