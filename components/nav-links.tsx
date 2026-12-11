"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import { ChevronDownIcon, MenuIcon, SettingsIcon, XIcon } from "lucide-react";
import { cn } from "cn";

export interface NavLink {
  href: string;
  label: string;
  /** Solo es la página activa si la ruta coincide exacta (ej. "/" no debe marcar todo). */
  exacto?: boolean;
  /** Expresión regular (texto) que decide cuándo la página está activa, cuando varias entradas comparten prefijo de ruta. */
  patron?: string;
  /** Subtítulo dentro del menú del grupo (p. ej. «Planillas», «Consulta»); los enlaces seguidos con la misma sección van juntos. */
  seccion?: string;
}

/** Enlaces seguidos con la misma sección, en bloques. */
const porSeccion = (links: NavLink[]) =>
  links.reduce<{ seccion?: string; links: NavLink[] }[]>((acc, l) => {
    const ult = acc[acc.length - 1];
    if (ult && ult.seccion === l.seccion) ult.links.push(l);
    else acc.push({ seccion: l.seccion, links: [l] });
    return acc;
  }, []);

export interface NavGrupo {
  titulo: string | null;
  /** Se dibuja como ícono de tuerca (desde lg); debajo de lg es una sección más. */
  ajustes?: boolean;
  links: NavLink[];
}

// Enlaces de la barra, mobile first: en celular y tablet, botón «Menú» con las secciones en un panel
// (botones grandes); desde lg, en la fila: un menú desplegable por grupo y la tuerca de configuración. Se resalta la página actual.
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
        "inline-flex shrink-0 items-center rounded-lg text-sm font-medium whitespace-nowrap transition active:scale-[0.98]",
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
        {grupos.map((g) =>
          g.titulo === null ? (
            g.links.map((l) => enlace(l, "h-11 px-2.5"))
          ) : (
            <Menu.Root key={g.titulo}>
              <Menu.Trigger
                aria-label={g.ajustes ? "Configuración" : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  g.ajustes && "ml-auto min-w-11 justify-center",
                  g.links.some(activo) ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-muted hover:text-foreground data-popup-open:bg-muted data-popup-open:text-foreground",
                )}
              >
                {g.ajustes ? <SettingsIcon className="size-5" aria-hidden /> : <>{g.titulo}<ChevronDownIcon className="size-4" aria-hidden /></>}
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner align={g.ajustes ? "end" : "start"} sideOffset={4} className="z-50">
                  <Menu.Popup className="min-w-48 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
                    {porSeccion(g.links).map((b, i) => (
                      <Menu.Group key={b.seccion ?? i} className={cn(i > 0 && "mt-1 border-t pt-1")}>
                        {b.seccion && <Menu.GroupLabel className="px-3 pt-1.5 pb-1 text-xs font-medium text-muted-foreground uppercase">{b.seccion}</Menu.GroupLabel>}
                        {b.links.map((l) => (
                          <Menu.LinkItem
                            key={l.href}
                            render={<Link href={l.href} />}
                            aria-current={activo(l) ? "page" : undefined}
                            className={cn(
                              "flex min-h-11 items-center rounded-md px-3 text-sm font-medium outline-none data-highlighted:bg-muted",
                              activo(l) && "bg-primary text-primary-foreground data-highlighted:bg-primary",
                            )}
                          >
                            {l.label}
                          </Menu.LinkItem>
                        ))}
                      </Menu.Group>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          ),
        )}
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
                  {porSeccion(g.links).map((b, i) => (
                    <div key={b.seccion ?? i} className="space-y-1">
                      {b.seccion && <h3 className="px-1 text-[11px] text-muted-foreground">{b.seccion}</h3>}
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{b.links.map((l) => enlace(l, "h-12 px-3"))}</div>
                    </div>
                  ))}
                </section>
              ))}
            </nav>
          </>
        )}
      </div>
    </>
  );
}
