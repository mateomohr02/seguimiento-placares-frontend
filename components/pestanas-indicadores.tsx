import Link from "next/link";
import { cn } from "cn";
import { PERMISOS, puede, type Sesion } from "@/lib/auth/permisos";

// Una sola entrada «Indicadores» en la barra; desde acá se pasa a los de cada estación (mantiene las fechas elegidas).
const PESTANAS = [
  { id: "calidad", href: "/indicadores", label: "Calidad · terminados", permiso: PERMISOS.CALIDAD_INDICADORES },
  { id: "armado", href: "/indicadores/armado", label: "Armado", permiso: PERMISOS.CALIDAD_INDICADORES },
  { id: "termolaminado", href: "/planillas/indicadores", label: "Termolaminado", permiso: PERMISOS.PLANILLAS_INDICADORES },
] as const;

export function PestanasIndicadores({ sesion, actual, desde, hasta }: { sesion: Sesion; actual: (typeof PESTANAS)[number]["id"]; desde: string; hasta: string }) {
  const visibles = PESTANAS.filter((p) => puede(sesion, p.permiso));
  return (
    <nav aria-label="Indicadores por estación" className="flex flex-wrap gap-1 border-b">
      {visibles.map((p) => (
        <Link
          key={p.id}
          href={`${p.href}?desde=${desde}&hasta=${hasta}`}
          aria-current={p.id === actual ? "page" : undefined}
          className={cn("-mb-px inline-flex h-11 items-center border-b-2 px-4 text-sm font-medium", p.id === actual ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
