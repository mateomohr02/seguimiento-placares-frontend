import Link from "next/link";
import { getSesion } from "@/lib/auth/sesion";
import { PERMISOS, estacionesVisibles, puede, puedeCompletarPlanilla, puedeCargarReclamos, puedeControlarArmado, puedeControlarCalidad, puedeVerArmado, puedeVerCalidad, type Sesion } from "@/lib/auth/permisos";
import { LogoNeostone } from "@/components/logo-neostone";
import { UsuarioMenu } from "@/components/usuario-menu";
import { NavLinks, type NavGrupo } from "@/components/nav-links";

// Barra superior de toda la app (con sesión): por área (Termolaminado, Calidad) sus planillas y su consulta, más la
// planificación y a los registros desde cualquier pantalla (órdenes, documentación de un pedido,
// visores…), junto al usuario. Alto fijo (--barra-h) para que las pantallas completas lo descuenten.
// Gerencia (solo lectura): Indicadores primero, «Estaciones de trabajo» por área con sus registros, planificación y órdenes.
function gruposGerencia(sesion: Sesion): NavGrupo[] {
  const grupos: NavGrupo[] = [
    { titulo: null, links: [{ href: "/indicadores", label: "Indicadores", patron: "^/(planillas/)?indicadores(/armado)?/?$" }] },
  ];

  const estaciones: NavGrupo["links"] = [];
  if (puede(sesion, PERMISOS.PLANILLAS_VER) && estacionesVisibles(sesion).length > 0) estaciones.push({ href: "/planillas/registros", label: "Registros", seccion: "Termolaminado" });
  if (puedeVerCalidad(sesion)) {
    estaciones.push({ href: "/calidad/registros", label: "Registros", seccion: "Calidad" });
    estaciones.push({ href: "/calidad/reclamos", label: "Reclamos", seccion: "Calidad" });
  }
  if (puedeVerArmado(sesion)) estaciones.push({ href: "/armado/registros", label: "Registros", seccion: "Armado" });
  if (estaciones.length > 0) grupos.push({ titulo: "Estaciones de trabajo", links: estaciones });

  if (puede(sesion, PERMISOS.DOCUMENTACION_VER) && puede(sesion, PERMISOS.PLANILLAS_VER)) {
    grupos.push({ titulo: null, links: [{ href: "/planificacion", label: "Planificación" }] });
  }
  grupos.push({ titulo: null, links: [{ href: "/", label: "Órdenes", exacto: true }] });
  return grupos;
}

function gruposDe(sesion: Sesion): NavGrupo[] {
  if (sesion.rol === "gerencia") return gruposGerencia(sesion);
  const grupos: NavGrupo[] = [{ titulo: null, links: [{ href: "/", label: "Órdenes", exacto: true }] }];

  // Planificación: entrada propia (no es solo de Termolaminado; cada uno ve la de sus estaciones, p. ej. la de Calidad).
  if (puede(sesion, PERMISOS.DOCUMENTACION_VER) && puede(sesion, PERMISOS.PLANILLAS_VER)) {
    grupos.push({ titulo: null, links: [{ href: "/planificacion", label: "Planificación" }] });
  }

  // Cada área agrupa sus planillas (lo que se completa) y su consulta (diseño.md §23.25).
  // Termolaminado: solo los tipos de planilla de las estaciones del usuario, en el orden del proceso; técnica y admin ven los tres.
  const termolaminado: NavGrupo["links"] = [
    { href: "/planillas/lijado", label: "Lijado", estacion: "LIJADO" },
    { href: "/planillas/encolado", label: "Encolado", estacion: "ENCOLADO" },
    { href: "/planillas/pvc", label: "PVC", estacion: "PVC" },
  ]
    .filter((p) => puedeCompletarPlanilla(sesion, p.estacion))
    .map(({ href, label }) => ({ href, label, seccion: "Planillas" }));
  if (puede(sesion, PERMISOS.PLANILLAS_VER) && estacionesVisibles(sesion).length > 0) {
    // La trazabilidad de un pedido se abre desde Registros e Indicadores (para que la barra entre en una tablet).
    termolaminado.push({ href: "/planillas/registros", label: "Registros", seccion: "Consulta" });
  }
  if (termolaminado.length > 0) grupos.push({ titulo: "Termolaminado", links: termolaminado });

  // Calidad: escanear y parte del día (operarios de una estación con «Fin de línea»; el resto lo ve en solo lectura), reclamos e indicadores.
  const calidad: NavGrupo["links"] = [];
  if (puedeControlarCalidad(sesion)) calidad.push({ href: "/calidad", label: "Escanear", patron: "^/calidad(/[^/]+/escanear)?/?$", seccion: "Planillas" });
  if (puedeControlarCalidad(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) {
    calidad.push({ href: "/calidad/parte", label: "Parte Diario", patron: "^/calidad/parte/?$|^/calidad/(?!indicadores|reclamos|parte|registros)[^/]+/?$", seccion: "Planillas" });
  }
  if (puedeCargarReclamos(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) calidad.push({ href: "/calidad/reclamos", label: "Reclamos", seccion: "Planillas" });
  if (puedeControlarCalidad(sesion) || puede(sesion, PERMISOS.CALIDAD_INDICADORES)) calidad.push({ href: "/calidad/registros", label: "Registros", seccion: "Consulta" });
  if (calidad.length > 0) grupos.push({ titulo: "Calidad", links: calidad });

  // Armado: escanear y parte del día (operarios de una estación con «Armado»); los registros también los ve quien ve Calidad.
  const armado: NavGrupo["links"] = [];
  if (puedeControlarArmado(sesion)) {
    armado.push({ href: "/armado", label: "Escanear", patron: "^/armado(/[^/]+/escanear)?/?$", seccion: "Planillas" });
    armado.push({ href: "/armado/parte", label: "Parte Diario", patron: "^/armado/parte/?$|^/armado/(?!registros|parte)[^/]+/?$", seccion: "Planillas" });
  }
  if (puedeVerArmado(sesion)) armado.push({ href: "/armado/registros", label: "Registros", seccion: "Consulta" });
  if (armado.length > 0) grupos.push({ titulo: "Armado", links: armado });

  // Indicadores: una sola entrada (Calidad por defecto); las demás estaciones, en pestañas dentro de la vista.
  const verCalidad = puede(sesion, PERMISOS.CALIDAD_INDICADORES);
  if (verCalidad || puede(sesion, PERMISOS.PLANILLAS_INDICADORES)) {
    grupos.push({ titulo: null, links: [{ href: verCalidad ? "/indicadores" : "/planillas/indicadores", label: "Indicadores", patron: "^/(planillas/)?indicadores(/armado)?/?$" }] });
  }

  // Tuerca: configuración de fábrica (planillas) y alta/baja de personas, PIN, rol y estaciones (técnica / admin).
  const configuracion = [];
  if (puede(sesion, PERMISOS.PLANILLAS_CONFIGURAR)) configuracion.push({ href: "/planillas/configuracion", label: "Configuración de Fábrica" });
  if (puede(sesion, PERMISOS.USUARIOS_GESTIONAR)) configuracion.push({ href: "/usuarios", label: "Configurar Usuarios" });
  if (configuracion.length > 0) grupos.push({ titulo: "Configuración", ajustes: true, links: configuracion });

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
      <Link href={sesion.rol === "gerencia" ? "/indicadores" : "/"} aria-label="Ir al inicio" className="shrink-0">
        <LogoNeostone className="w-24 xl:w-32" />
      </Link>
      <NavLinks grupos={gruposDe(sesion)} />
      <div className="ml-auto min-w-0">
        <UsuarioMenu />
      </div>
    </header>
  );
}
