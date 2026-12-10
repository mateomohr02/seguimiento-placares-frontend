"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon, XIcon } from "lucide-react";
import { cn } from "cn";

export interface NavLink {
  href: string;
  label: string;
  /** Solo es la página activa si la ruta coincide exacta (ej. "/" no debe marcar todo). */
  exacto?: boolean;
  /** Expresión regular (texto) que decide cuándo la página está activa, cuando varias entradas comparten prefijo de ruta. */
  patron?: string;
}

export interface NavGrupo {
  titulo: string | null;
  links: NavLink[];
}

// Enlaces de la barra, mobile first: en celular y tablet, botón «Menú» con las secciones en un panel
// (botones grandes); desde lg, en la fila (se desplazan horizontalmente si no entran). Se resalta la página actual.
export function NavLinks({ grupos }: { grupos: NavGrupo[] }) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const activo = (l: NavLink) =>
    l.patron ? new RegExp(l.patron).test(pathname) : l.exacto ? pathname === l.href : pathname === l.href || pathname.startsWith(`${l.href}/`);
  const enlace = (l: NavLink, clase: string) => (
    <Link
      key={l.href}
      href={l.href}
      aria-current={activo(l) ? "page" : undefined}
      onClick={() => setAbierto(false)}
      className={cn(
        "inline-flex items-center rounded-lg text-sm font-medium whitespace-nowrap transition active:scale-[0.98]",
        clase,
        activo(l) ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-muted hover:text-foreground",
      )}
    >
      {l.label}
    </Link>
  );

  return (
    <>
      <nav aria-label="Principal" className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] lg:flex">
        {grupos.map((g, i) => (
          <div key={g.titulo ?? i} className={cn("flex shrink-0 items-center gap-1", i > 0 && "ml-1 border-l pl-2")}>
            {g.titulo && <span className="hidden text-xs font-medium text-muted-foreground uppercase xl:inline">{g.titulo}</span>}
            {g.links.map((l) => enlace(l, "h-10 px-2.5"))}
          </div>
        ))}
      </nav>

      <div className="order-last lg:hidden" onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls="menu-principal"
          onClick={() => setAbierto((a) => !a)}
          className="inline-flex size-11 items-center justify-center rounded-lg border hover:bg-muted"
        >
          {abierto ? <XIcon className="size-5" aria-hidden /> : <MenuIcon className="size-5" aria-hidden />}
          <span className="sr-only">{abierto ? "Cerrar menú" : "Abrir menú"}</span>
        </button>
        {abierto && (
          <>
            {/* Fondo: tocar afuera cierra el panel. */}
            <div className="fixed inset-x-0 top-(--barra-h) bottom-0 bg-foreground/20" aria-hidden onClick={() => setAbierto(false)} />
            <nav
              id="menu-principal"
              aria-label="Principal"
              className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--barra-h))] overflow-y-auto border-b bg-background px-3 py-3 shadow-lg"
            >
              {grupos.map((g, i) => (
                <section key={g.titulo ?? i} className={cn("flex flex-col gap-1.5 py-2", i > 0 && "border-t")}>
                  {g.titulo && <h2 className="px-1 text-xs font-medium text-muted-foreground uppercase">{g.titulo}</h2>}
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{g.links.map((l) => enlace(l, "h-12 px-3"))}</div>
                </section>
              ))}
            </nav>
          </>
        )}
      </div>
    </>
  );
}
