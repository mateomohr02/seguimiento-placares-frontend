import Link from "next/link";
import { getSesion } from "@/lib/auth/sesion";
import { PERMISOS, estacionesVisibles, puede, puedeCompletarPlanilla, puedeCargarReclamos, puedeControlarCalidad, type Sesion } from "@/lib/auth/permisos";
import { LogoNeostone } from "@/components/logo-neostone";
import { UsuarioMenu } from "@/components/usuario-menu";
import { NavLinks, type NavGrupo } from "@/components/nav-links";

// Barra superior de toda la app (con sesión): acceso a las planillas de Termolaminado, a la
// planificación y a los registros desde cualquier pantalla (órdenes, documentación de un pedido,
// visores…), junto al usuario. Alto fijo (--barra-h) para que las pantallas completas lo descuenten.
function gruposDe(sesion: Sesion): NavGrupo[] {
  const grupos: NavGrupo[] = [{ titulo: null, links: [{ href: "/", label: "Órdenes", exacto: true }] }];

  // Solo los tipos de planilla de las estaciones de trabajo del usuario (en el orden del proceso); si está en varias estaciones con el mismo tipo, elige en cuál al entrar. Técnica y admin ven los tres.
  const planillas = [
    { href: "/planillas/lijado", label: "Lijado", estacion: "LIJADO" },
    { href: "/planillas/encolado", label: "Encolado", estacion: "ENCOLADO" },
    { href: "/planillas/pvc", label: "PVC", estacion: "PVC" },
  ].filter((p) => puedeCompletarPlanilla(sesion, p.estacion));
  if (planillas.length > 0) grupos.push({ titulo: "Planillas", links: planillas });

  // Planificación: entrada propia (no es solo de Termolaminado; cada uno ve la de sus estaciones, p. ej. la de Calidad).
  if (puede(sesion, PERMISOS.DOCUMENTACION_VER) && puede(sesion, PERMISOS.PLANILLAS_VER)) {
    grupos.push({ titulo: null, links: [{ href: "/planificacion", label: "Planificación" }] });
  }

  const termolaminado = [];
  if (puede(sesion, PERMISOS.PLANILLAS_VER) && estacionesVisibles(sesion).length > 0) {
    // La trazabilidad de un pedido se abre desde Registros e Indicadores (para que la barra entre en una tablet).
    termolaminado.push({ href: "/planillas/registros", label: "Registros" });
  }
  if (puede(sesion, PERMISOS.PLANILLAS_CONFIGURAR)) termolaminado.push({ href: "/planillas/configuracion", label: "Configurar" });
  if (termolaminado.length > 0) grupos.push({ titulo: "Termolaminado", links: termolaminado });

  // Calidad: escanear y parte del día (operarios de una estación con «Fin de línea»; el resto lo ve en solo lectura), reclamos e indicadores.
  const calidad = [];
  if (puedeControlarCalidad(sesion)) calidad.push({ href: "/calidad", label: "Escanear", patron: "^/calidad(/[^/]+/escanear)?/?$" });
  if (puedeControlarCalidad(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) {
    calidad.push({ href: "/calidad/parte", label: "Parte Diario", patron: "^/calidad/parte/?$|^/calidad/(?!indicadores|reclamos|parte|registros)[^/]+/?$" });
  }
  if (puedeCargarReclamos(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) calidad.push({ href: "/calidad/reclamos", label: "Reclamos" });
  if (puedeControlarCalidad(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) calidad.push({ href: "/calidad/registros", label: "Registros" });
  if (calidad.length > 0) grupos.push({ titulo: "Calidad", links: calidad });

  // Indicadores: una sola entrada (Calidad por defecto); las demás estaciones, en pestañas dentro de la vista.
  const verCalidad = puede(sesion, PERMISOS.CALIDAD_INDICADORES);
  if (verCalidad || puede(sesion, PERMISOS.PLANILLAS_INDICADORES)) {
    grupos.push({ titulo: null, links: [{ href: verCalidad ? "/indicadores" : "/planillas/indicadores", label: "Indicadores", patron: "^/(planillas/)?indicadores/?$" }] });
  }

  // Alta y baja de personas, PIN, rol y estaciones de trabajo (técnica / admin).
  if (puede(sesion, PERMISOS.USUARIOS_GESTIONAR)) grupos.push({ titulo: null, links: [{ href: "/usuarios", label: "Usuarios" }] });

  return grupos;
}

export async function BarraNavegacion() {
  let sesion: Sesion | null = null;
  try {
    sesion = await getSesion();
  } catch {
    // Backend caído: la barra no se muestra (el NetworkGuard ya avisa).
  }
  if (!sesion) return null;

  return (
    // Mobile first: una fila con logo, usuario y botón «Menú» que despliega las secciones; desde lg, los enlaces en la fila.
    <header className="sticky top-0 z-40 flex h-(--barra-h) items-center gap-2 sm:gap-3 border-b bg-background/95 px-3 backdrop-blur supports-backdrop-filter:bg-background/80">
      <Link href="/" aria-label="Ir al inicio" className="shrink-0">
        <LogoNeostone className="w-24 xl:w-32" />
      </Link>
      <NavLinks grupos={gruposDe(sesion)} />
      <div className="ml-auto min-w-0">
        <UsuarioMenu />
      </div>
    </header>
  );
}
