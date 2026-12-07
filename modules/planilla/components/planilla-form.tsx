"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2Icon, CheckIcon, ClockIcon, LockIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { ETIQUETA_ESTACION, fechaCorta, rutaPlanilla } from "../lib/estaciones";
import { actualizarFilaLocal, borrarFotoLocal, listarFotosLocales, type FotoLocal } from "../lib/fotos-locales";
import { AYUDA_TIPO, codigoDeReclamo, digitosDeReclamo, ETIQUETA_TIPO, esReclamoValido, TIPOS_NUEVOS } from "../lib/tipos-registro";
import type { Estacion, EstadoPlanilla, FotoFila, MesaTamano, OperarioDisponible, OperarioPlanilla, PedidoTermolaminado, Planilla, TipoRegistro } from "../types/planilla.types";
import { EtiquetaTipo } from "./etiqueta-tipo";
import { SelectorPedido, type PedidoElegido } from "./selector-pedido";
import { FotosFila, subirFoto, type FotoPendiente } from "./fotos-fila";

// Formulario de una planilla de producción (Lijado, Encolado o PVC) de un día. Mientras
// es BORRADOR se guarda sola en el servidor (así no se pierde si se cierra la sesión);
// "Guardar planilla" la cierra, y una planilla guardada se puede corregir (el servidor
// conserva la versión previa). Diseño.md §14.

/** Pedido de una tanda de PVC: código y piezas de ese pedido que entraron en la tanda. */
interface PedidoForm {
  key: string;
  id?: string;
  pedido_codigo: string;
  cantidad_piezas: string;
}

interface FilaForm {
  key: string;
  id?: string;
  /** null = registro nuevo al que todavía no se le eligió el tipo (no se guarda hasta elegirlo). */
  tipo: TipoRegistro | null;
  hora_inicio: string;
  hora_fin: string;
  pedido_codigo: string;
  cantidad_piezas: string;
  observaciones: string;
  colocacion_pvc: string;
  perfilado: string;
  colores: string;
  /** PVC: tamaño y cantidad de mesas de la tanda, y sus pedidos. */
  mesa_tamano: MesaTamano | "";
  mesa_cantidad: string;
  pedidos: PedidoForm[];
  fotos: FotoFila[];
  /** Fotos de un ítem que todavía no existe en el servidor: se suben solas al guardar. */
  pendientes: FotoPendiente[];
}

type CampoTexto = Exclude<keyof FilaForm, "key" | "id" | "fotos" | "pendientes" | "pedidos" | "mesa_tamano" | "tipo">;

/** Lo que queda por cargar de un pedido en esta planilla: total y lo ya cargado en OTRAS planillas del mismo tipo (null = no existe / sin piezas a termolaminar). */
type Tope = Pick<PedidoTermolaminado, "total" | "cargado" | "restante">;

const AUTOSAVE_MS = 1200;
// Identifica esta pestaña: las claves `fNN` de los ítems sin guardar se repiten entre sesiones.
const SESION = Math.random().toString(36).slice(2, 8);
const MSG_DESACTUALIZADA = "Esta planilla cambió en otra pestaña o equipo. Recargá para ver lo último.";

/** Aviso central (diálogo) por un guardado que no se pudo hacer. */
interface Aviso {
  titulo: string;
  mensaje: string;
  recargar?: boolean;
}
type Huerfana = FotoLocal & { url: string };
let contadorKey = 0;
const nuevaKey = () => `f${++contadorKey}`;
const MAX_PEDIDOS = 30;

const pedidoVacio = (): PedidoForm => ({ key: nuevaKey(), pedido_codigo: "", cantidad_piezas: "" });

const vacia = (): FilaForm => ({
  key: nuevaKey(),
  tipo: null,
  hora_inicio: "",
  hora_fin: "",
  pedido_codigo: "",
  cantidad_piezas: "",
  observaciones: "",
  colocacion_pvc: "",
  perfilado: "",
  colores: "",
  mesa_tamano: "",
  mesa_cantidad: "",
  pedidos: [pedidoVacio()],
  fotos: [],
  pendientes: [],
});

const desdeServidor = (p: Planilla): FilaForm[] =>
  p.filas.map((f) => ({
    key: nuevaKey(),
    id: f.id,
    tipo: f.tipo ?? "ANTERIOR",
    hora_inicio: f.hora_inicio ?? "",
    hora_fin: f.hora_fin ?? "",
    // En Muestras la app pone «MUESTRA»: en pantalla no hay código.
    pedido_codigo: f.tipo === "MUESTRAS" ? "" : f.pedido_codigo,
    cantidad_piezas: f.cantidad_piezas === null ? "" : String(f.cantidad_piezas),
    observaciones: f.observaciones ?? "",
    colocacion_pvc: f.colocacion_pvc ?? "",
    perfilado: f.perfilado ?? "",
    colores: f.colores ?? "",
    mesa_tamano: f.mesa_tamano ?? "",
    mesa_cantidad: f.mesa_cantidad === null || f.mesa_cantidad === undefined ? "" : String(f.mesa_cantidad),
    pedidos:
      f.pedidos?.length > 0
        ? f.pedidos.map((x) => ({
            key: nuevaKey(),
            id: x.id,
            pedido_codigo: f.tipo === "MUESTRAS" ? "" : x.pedido_codigo,
            cantidad_piezas: x.cantidad_piezas === null || x.cantidad_piezas === undefined ? "" : String(x.cantidad_piezas),
          }))
        : [pedidoVacio()],
    fotos: f.fotos,
    pendientes: [],
  }));

const num = (s: string) => (s.trim() === "" ? null : Number(s));

// `operarios` son los ids de usuario de las personas elegidas (los nombres viejos sin usuario no se mandan: el servidor los conserva).
// En PVC cada fila es una tanda de mesas (con sus pedidos; el servidor descarta los pedidos totalmente vacíos); en Lijado y Encolado, un pedido.
const hacerBody = (estado: EstadoPlanilla, operarios: string[], filas: FilaForm[], pvc: boolean) => ({
  estado,
  operarios,
  // Un registro nuevo sin tipo elegido todavía no se manda (el servidor exige el tipo).
  filas: filas.filter((f) => f.tipo).map((f) => ({
    id: f.id,
    tipo: f.tipo,
    // Una hora a medio escribir no se manda (queda vacía) hasta que esté completa.
    hora_inicio: HORA_VALIDA.test(f.hora_inicio) ? f.hora_inicio : "",
    hora_fin: HORA_VALIDA.test(f.hora_fin) ? f.hora_fin : "",
    observaciones: f.observaciones,
    ...(pvc
      ? {
          // Cantos: sin mesas ni cantidad; Muestras: una sola cantidad (sin código, lo pone el servidor).
          mesa_tamano: f.tipo === "CANTOS" ? null : f.mesa_tamano || null,
          mesa_cantidad: f.tipo === "CANTOS" ? null : num(f.mesa_cantidad),
          colores: f.colores,
          colocacion_pvc: f.colocacion_pvc,
          perfilado: f.perfilado,
          pedidos: (f.tipo === "MUESTRAS" || f.tipo === "CANTOS" ? f.pedidos.slice(0, 1) : f.pedidos).map((p) => ({
            id: p.id,
            pedido_codigo: f.tipo === "MUESTRAS" ? "" : p.pedido_codigo,
            cantidad_piezas: f.tipo === "CANTOS" ? null : num(p.cantidad_piezas),
          })),
        }
      : { pedido_codigo: f.tipo === "MUESTRAS" ? "" : f.pedido_codigo, cantidad_piezas: f.tipo === "CANTOS" ? null : num(f.cantidad_piezas) }),
  })),
});

const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

// Escribiendo solo números: "0610" → "06:10" (siempre 24 horas, sin AM/PM).
const formatearHora = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
};

const ahora = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Ids de las personas elegidas (los nombres viejos sin usuario no se mandan). */
const idsDe = (operarios: OperarioPlanilla[]) => operarios.flatMap((o) => (o.usuario_id ? [o.usuario_id] : []));

const fechaHora = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });

interface ExcesoServidor {
  codigo: string;
  total: number;
  cargado: number;
  restante: number;
  intento: number;
}

interface Sugerencia {
  codigo: string;
  referencia: string | null;
}

export function PlanillaForm({
  tipo: estacion,
  estacionTrabajoId,
  fecha,
  inicial,
  colores,
}: {
  /** Tipo de planilla: Lijado, Encolado o PVC. */
  tipo: Estacion;
  estacionTrabajoId: string;
  fecha: string;
  /** La planilla del día; si todavía no existe llega «virtual» con la preselección de operarios que calcula el servidor. */
  inicial: Planilla;
  colores: string[];
}) {
  const router = useRouter();
  const [filas, setFilas] = useState<FilaForm[]>(() => (inicial.filas.length > 0 ? desdeServidor(inicial) : [vacia()]));
  const [estado, setEstado] = useState<EstadoPlanilla>(inicial.estado ?? "BORRADOR");
  // Los operarios son personas de la estación de trabajo. Vienen preseleccionados y con el bloqueo ya calculado por el servidor.
  const [operarios, setOperarios] = useState<OperarioPlanilla[]>(inicial.operarios);
  const [disponibles, setDisponibles] = useState<OperarioDisponible[]>(inicial.operarios_disponibles);
  const [puedeCambiarBloqueados, setPuedeCambiarBloqueados] = useState(inicial.puede_cambiar_bloqueados);
  const [actualizadaEn, setActualizadaEn] = useState<string | null>(inicial.id ? inicial.actualizado_en : null);
  const [modificadaPor, setModificadaPor] = useState<string | null>(inicial.id ? inicial.modificado_por : null);
  const [versiones, setVersiones] = useState(inicial.versiones?.length ?? 0);
  const [planillaId, setPlanillaId] = useState<string | null>(inicial.id || null);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // Otra pestaña/equipo cambió la planilla: se frena el autoguardado hasta recargar.
  const [desactualizada, setDesactualizada] = useState(false);
  // Fotos guardadas en el equipo de un registro que nunca llegó a guardarse.
  const [huerfanas, setHuerfanas] = useState<Huerfana[]>([]);
  const [destinoHuerfanas, setDestinoHuerfanas] = useState("");
  // Cada cambio dispara un intento de subir las fotos pendientes.
  const [disparo, setDisparo] = useState(0);
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  // Tope de cada pedido elegido (Pedido): null = no existe o sin piezas a termolaminar; sin entrada = todavía se está trayendo.
  const [topes, setTopes] = useState<Record<string, Tope | null>>({});
  // Errores del servidor junto al registro afectado (por key de fila).
  const [erroresFila, setErroresFila] = useState<Record<string, string>>({});
  // Fila a la que se le está cambiando el tipo.
  const [cambiandoTipo, setCambiandoTipo] = useState<string | null>(null);
  // Referencia (obra/cliente) de los pedidos elegidos, solo para mostrarla.
  const [referencias, setReferencias] = useState<Record<string, string>>({});
  const planillaIdRef = useRef<string | null>(inicial.id || null);
  // Versión de la planilla que tiene esta pestaña; el servidor rechaza el guardado si cambió en otra.
  const versionRef = useRef<string | null>(inicial.id ? inicial.actualizado_en : null);
  const desactualizadaRef = useRef(false);
  const recargandoRef = useRef(false);
  const subiendoRef = useRef(0);
  const recuperadoRef = useRef(false);
  const planillaClave = `${estacionTrabajoId}|${estacion}|${fecha}`;
  const pidiendoRef = useRef(new Set<string>());

  const filasRef = useRef(filas);
  const operariosRef = useRef(operarios);
  const estadoRef = useRef(estado);
  const cambiosRef = useRef(0);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const subidasRef = useRef(new Set<string>());
  const nPendientes = filas.reduce((s, f) => s + f.pendientes.length, 0);
  const hayPendientes = nPendientes > 0;
  const sugerirTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const esPvc = estacion === "PVC";

  useEffect(() => {
    filasRef.current = filas;
    operariosRef.current = operarios;
    estadoRef.current = estado;
  });

  // Sube las fotos que esperaban a que su ítem existiera. Una que falla no corta las demás: queda pendiente (y en el equipo).
  // Devuelve cuántas quedaron sin subir.
  const subirPendientes = useCallback(async (idPorKey: Map<string, string | undefined>) => {
    const lista = filasRef.current.flatMap((f) => f.pendientes.map((p) => ({ key: f.key, filaId: f.id ?? idPorKey.get(f.key), p })));
    let subidas = 0;
    let falladas = 0;
    let ultimoError = "";
    for (const { key, filaId, p } of lista) {
      if (!filaId || subidasRef.current.has(p.id)) continue;
      subidasRef.current.add(p.id);
      const r = await subirFoto(filaId, p.blob);
      if ("error" in r) {
        subidasRef.current.delete(p.id);
        falladas++;
        ultimoError = r.error;
        continue;
      }
      subidas++;
      void borrarFotoLocal(p.id);
      URL.revokeObjectURL(p.url);
      setFilas((prev) => prev.map((f) => (f.key === key ? { ...f, pendientes: f.pendientes.filter((x) => x.id !== p.id), fotos: [...f.fotos, r.foto] } : f)));
    }
    if (falladas > 0) toast.error(`${ultimoError} ${falladas === 1 ? "1 foto sigue" : `${falladas} fotos siguen`} en el equipo; se reintenta al guardar o con «Reintentar».`);
    return lista.length - subidas;
  }, []);

  // Guarda el estado actual del formulario. Los guardados van de a uno (en cola) para que
  // una fila nueva reciba su id antes de que se mande otra vez y no se duplique.
  const guardar = useCallback(
    // `manual` = lo pidió la persona (botón, cambio de fecha): los errores van al aviso central; los del autoguardado, en línea.
    (destino: EstadoPlanilla, manual = false): Promise<{ ok: true; faltan: number } | { ok: false; message: string }> => {
      const tarea = cola.current.then(async () => {
        if (desactualizadaRef.current) {
          setAviso({ titulo: "La planilla cambió", mensaje: MSG_DESACTUALIZADA, recargar: true });
          return { ok: false as const, message: MSG_DESACTUALIZADA };
        }
        const vistos = cambiosRef.current;
        const enviadas = filasRef.current.filter((f) => f.tipo);
        setGuardando(true);
        try {
          const res = await fetch(`/planillas-api/dia/${encodeURIComponent(estacionTrabajoId)}/${estacion}/${fecha}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...hacerBody(destino, idsDe(operariosRef.current), enviadas, estacion === "PVC"), version: versionRef.current }),
          });
          const body = (await res.json().catch(() => null)) as { data?: Planilla | ExcesoServidor[]; message?: string } | null;
          if (!res.ok || !body?.data || Array.isArray(body.data)) {
            if (res.status === 409 && (body?.data as { motivo?: string } | undefined)?.motivo === "PLANILLA_DESACTUALIZADA") {
              desactualizadaRef.current = true;
              setDesactualizada(true);
              setError(null);
              setAviso({ titulo: "La planilla cambió", mensaje: body?.message ?? MSG_DESACTUALIZADA, recargar: true });
              return { ok: false as const, message: body?.message ?? MSG_DESACTUALIZADA };
            }
            const todas = filasRef.current;
            // «Fila 2: …» del servidor cuenta solo los registros con tipo: se muestra con la numeración de la pantalla.
            const message = (body?.message ?? "No se pudo guardar la planilla.").replace(/Fila (\d+)/g, (_m, n: string) => {
              const k = enviadas[Number(n) - 1]?.key;
              const pos = todas.findIndex((f) => f.key === k);
              return pos >= 0 ? `${estacion === "PVC" ? "Registro" : "Ítem"} ${pos + 1}` : `Fila ${n}`;
            });
            const porFila: Record<string, string> = {};
            const m = /Fila (\d+)/.exec(body?.message ?? "");
            if (res.status === 409 && Array.isArray(body?.data)) {
              // Tope excedido: se marca cada registro de ese pedido y se actualiza lo que queda.
              const excesos = body.data as ExcesoServidor[];
              setTopes((prev) => ({ ...prev, ...Object.fromEntries(excesos.map((e) => [e.codigo, { total: e.total, cargado: e.cargado, restante: e.restante }])) }));
              for (const e of excesos) {
                for (const f of enviadas) {
                  if (f.tipo === "PEDIDO" && (f.pedido_codigo === e.codigo || f.pedidos.some((x) => x.pedido_codigo === e.codigo))) {
                    porFila[f.key] = `Pedido ${e.codigo}: quedan ${e.restante} de ${e.total}, intentaste cargar ${e.intento}. Bajá la cantidad.`;
                  }
                }
              }
            } else if (m && enviadas[Number(m[1]) - 1]) {
              const detalle = (body?.message ?? "").replace(/^Fila \d+(\s*\([^)]*\))?:\s*/, "");
              porFila[enviadas[Number(m[1]) - 1].key] = detalle.charAt(0).toUpperCase() + detalle.slice(1);
            }
            setErroresFila(porFila);
            if (manual) {
              setError(null);
              setAviso({ titulo: "No se pudo guardar la planilla", mensaje: message });
            } else setError(message);
            return { ok: false as const, message };
          }
          const p = body.data;
          // La respuesta trae las filas en el mismo orden que se enviaron: se les asigna su id.
          const idPorKey = new Map(enviadas.map((f, i) => [f.key, p.filas[i]?.id]));
          setFilas((prev) => prev.map((f) => (f.id ? f : { ...f, id: idPorKey.get(f.key) })));
          versionRef.current = p.actualizado_en;
          // Las fotos guardadas en el equipo de un ítem nuevo pasan a quedar asociadas a su id.
          for (const f of filasRef.current) {
            const nuevoId = f.id ? undefined : idPorKey.get(f.key);
            if (nuevoId) f.pendientes.forEach((x) => void actualizarFilaLocal(x.id, nuevoId));
          }
          setEstado(p.estado);
          // El servidor recalcula el bloqueo (quien ya figura en una planilla empezada queda bloqueado) y la lista de personas.
          if (cambiosRef.current === vistos) setOperarios(p.operarios);
          setDisponibles(p.operarios_disponibles);
          setPuedeCambiarBloqueados(p.puede_cambiar_bloqueados);
          setActualizadaEn(p.actualizado_en);
          setModificadaPor(p.modificado_por);
          setVersiones(p.versiones.length);
          setPlanillaId(p.id);
          planillaIdRef.current = p.id;
          setErroresFila({});
          setError(null);
          if (cambiosRef.current === vistos) setSucio(false);
          const faltan = await subirPendientes(new Map(enviadas.map((f, i) => [f.key, p.filas[i]?.id])));
          return { ok: true as const, faltan };
        } catch {
          const message = "No se pudo comunicar con el servidor. Los cambios siguen en pantalla.";
          if (manual) setAviso({ titulo: "No se pudo guardar la planilla", mensaje: message });
          else setError(message);
          return { ok: false as const, message };
        } finally {
          setGuardando(false);
        }
      });
      cola.current = tarea;
      return tarea;
    },
    [estacion, estacionTrabajoId, fecha, subirPendientes],
  );

  // Trae el tope de los pedidos (tipo Pedido) que están elegidos y todavía no se conocen (por ejemplo, al abrir una planilla guardada).
  useEffect(() => {
    const codigos = new Set<string>();
    for (const f of filas) {
      if (f.tipo !== "PEDIDO") continue;
      if (esPvc) f.pedidos.forEach((p) => p.pedido_codigo && codigos.add(p.pedido_codigo));
      else if (f.pedido_codigo) codigos.add(f.pedido_codigo);
    }
    for (const c of codigos) {
      if (c in topes || pidiendoRef.current.has(c)) continue;
      pidiendoRef.current.add(c);
      const qs = new URLSearchParams({ estacion, ...(planillaIdRef.current ? { planilla_id: planillaIdRef.current } : {}) });
      fetch(`/planillas-api/pedidos-termolaminado/${encodeURIComponent(c)}?${qs}`)
        .then((r) => r.json().catch(() => null).then((b: { data?: PedidoTermolaminado } | null) => (r.ok && b?.data ? b.data : null)))
        .catch(() => null)
        .then((d) => {
          pidiendoRef.current.delete(c);
          setTopes((prev) => ({ ...prev, [c]: d ? { total: d.total, cargado: d.cargado, restante: d.restante } : null }));
          if (d?.referencia) setReferencias((prev) => ({ ...prev, [c]: d.referencia as string }));
        });
    }
  }, [filas, topes, estacion, esPvc]);

  // Guardado automático del borrador.
  useEffect(() => {
    if (!sucio || estado !== "BORRADOR" || desactualizada) return;
    const t = setTimeout(() => void guardar("BORRADOR"), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [sucio, estado, filas, operarios, guardar, desactualizada]);

  // Al abrir: las fotos que quedaron en el equipo de una sesión anterior. Las de un ítem que existe se suben solas;
  // las de un registro que nunca se guardó se ofrecen para asignar o descartar.
  useEffect(() => {
    if (recuperadoRef.current) return;
    recuperadoRef.current = true;
    void listarFotosLocales(planillaClave).then((lista) => {
      if (lista.length === 0) return;
      const ids = new Set(filasRef.current.flatMap((f) => (f.id ? [f.id] : [])));
      const propias = lista.filter((l) => ids.has(l.fila));
      setHuerfanas(lista.filter((l) => !ids.has(l.fila)).map((l) => ({ ...l, url: URL.createObjectURL(l.blob) })));
      if (propias.length === 0) return;
      setFilas((prev) =>
        prev.map((f) => {
          const mias = propias.filter((l) => l.fila === f.id && !f.pendientes.some((p) => p.id === l.id));
          return mias.length > 0 ? { ...f, pendientes: [...f.pendientes, ...mias.map((l) => ({ id: l.id, blob: l.blob, url: URL.createObjectURL(l.blob) }))] } : f;
        }),
      );
      setDisparo((d) => d + 1);
    });
  }, [planillaClave]);

  useEffect(() => {
    if (disparo === 0) return;
    cola.current = cola.current.then(() => subirPendientes(new Map()));
  }, [disparo, subirPendientes]);

  // Avisa antes de cerrar la pestaña con cambios o fotos sin subir (salvo al recargar desde el aviso de planilla cambiada).
  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => {
      if (!recargandoRef.current && (sucio || hayPendientes || guardando || subiendoRef.current > 0)) e.preventDefault();
    };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sucio, hayPendientes, guardando]);

  /** Pregunta antes de salir de la planilla si hay fotos sin subir o subiéndose. */
  function confirmarSalida() {
    const hay = subiendoRef.current > 0 || filasRef.current.some((f) => f.pendientes.length > 0);
    return !hay || window.confirm("Hay fotos que todavía no se subieron. Quedan guardadas en este equipo y se suben cuando vuelvas a abrir esta planilla. ¿Salir igual?");
  }

  function recargar() {
    recargandoRef.current = true;
    window.location.reload();
  }

  const editar = useCallback((fn: (prev: FilaForm[]) => FilaForm[]) => {
    cambiosRef.current++;
    setSucio(true);
    setFilas(fn);
  }, []);

  function alternarOperario(o: OperarioDisponible) {
    const actual = operariosRef.current.find((x) => x.usuario_id === o.usuario_id);
    // Un operario bloqueado no se puede quitar (salvo técnica/admin al corregir).
    if (actual?.bloqueado && !puedeCambiarBloqueados) return;
    cambiosRef.current++;
    setSucio(true);
    setOperarios((prev) =>
      prev.some((x) => x.usuario_id === o.usuario_id)
        ? prev.filter((x) => x.usuario_id !== o.usuario_id)
        : [...prev, { usuario_id: o.usuario_id, nombre: o.nombre, bloqueado: false }],
    );
  }

  function setCampo(key: string, campo: CampoTexto, valor: string) {
    editar((prev) => prev.map((f) => (f.key === key ? { ...f, [campo]: valor } : f)));
  }

  // Busca sugerencias de N° de pedido mientras se escribe (el valor ya viene en mayúsculas).
  function sugerirPedido(v: string) {
    if (sugerirTimer.current) clearTimeout(sugerirTimer.current);
    if (v.trim().length < 2) return setSugerencias([]);
    sugerirTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/planillas-api/pedidos-sugeridos?q=${encodeURIComponent(v.trim())}`);
        const body = (await res.json()) as { data?: Sugerencia[] };
        setSugerencias(body.data ?? []);
      } catch {
        setSugerencias([]);
      }
    }, 250);
  }

  function onPedido(key: string, valor: string) {
    const v = valor.toUpperCase();
    setCampo(key, "pedido_codigo", v);
    sugerirPedido(v);
  }

  function setPedido(key: string, pkey: string, campo: "pedido_codigo" | "cantidad_piezas", valor: string) {
    editar((prev) => prev.map((f) => (f.key === key ? { ...f, pedidos: f.pedidos.map((p) => (p.key === pkey ? { ...p, [campo]: valor } : p)) } : f)));
    if (campo === "pedido_codigo") sugerirPedido(valor);
  }

  function agregarPedido(key: string) {
    editar((prev) => prev.map((f) => (f.key === key && f.pedidos.length < MAX_PEDIDOS ? { ...f, pedidos: [...f.pedidos, pedidoVacio()] } : f)));
  }

  function quitarPedido(key: string, pkey: string) {
    editar((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        const resto = f.pedidos.filter((p) => p.key !== pkey);
        return { ...f, pedidos: resto.length > 0 ? resto : [pedidoVacio()] };
      }),
    );
  }

  function quitar(f: FilaForm) {
    const nFotos = f.fotos.length + f.pendientes.length;
    if (nFotos > 0 && !window.confirm(`Este ${esPvc ? "grupo de mesas" : "ítem"} tiene ${nFotos} foto(s). Si lo quitás dejan de verse en la planilla (en las que ya se subieron, queda copia en el historial). ¿Quitarlo?`)) return;
    f.pendientes.forEach((p) => {
      URL.revokeObjectURL(p.url);
      void borrarFotoLocal(p.id);
    });
    editar((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== f.key) : [vacia()]));
  }

  async function cerrar() {
    setError(null);
    const noSeGuardo = (mensaje: string) => setAviso({ titulo: "No se pudo guardar la planilla", mensaje });
    if (operariosRef.current.length === 0) {
      noSeGuardo("Tildá al menos un operario para guardar la planilla.");
      return;
    }
    const sinTipo = filasRef.current.findIndex((f) => !f.tipo);
    if (sinTipo >= 0) {
      noSeGuardo(`Elegí el tipo de registro del ${esPvc ? "grupo de mesas" : "ítem"} ${sinTipo + 1} (o quitalo) para guardar la planilla.`);
      return;
    }
    const sinFin = filasRef.current.findIndex((f) => f.tipo !== "ANTERIOR" && !f.hora_fin);
    if (sinFin >= 0) {
      noSeGuardo(`Falta la hora de fin del ${esPvc ? "grupo de mesas" : "ítem"} ${sinFin + 1} para guardar la planilla.`);
      return;
    }
    const r = await guardar("GUARDADA", true);
    if (r.ok) {
      if (r.faltan > 0) toast.warning(`La planilla se guardó, pero faltan subir ${r.faltan === 1 ? "1 foto" : `${r.faltan} fotos`}. Siguen en este equipo; tocá «Reintentar».`, { duration: 10000 });
      else toast.success(estadoRef.current === "GUARDADA" && versiones > 0 ? "Cambios guardados." : "Planilla guardada.");
      router.refresh();
    }
  }

  async function cambiarFecha(nueva: string) {
    if (!nueva || nueva === fecha) return;
    if (sucio) {
      if (estado === "BORRADOR") {
        const r = await guardar("BORRADOR", true);
        if (!r.ok) return;
      } else if (!window.confirm("Hay cambios sin guardar en esta planilla. ¿Descartarlos y cambiar de fecha?")) {
        return;
      }
    }
    if (!confirmarSalida()) return;
    router.push(rutaPlanilla(estacion, estacionTrabajoId, nueva));
  }

  function asignarHuerfanas(key: string) {
    const f = filasRef.current.find((x) => x.key === key);
    if (!f) return;
    const clave = f.id ?? `${SESION}:${f.key}`;
    const items = huerfanas.map((h) => ({ id: h.id, blob: h.blob, url: h.url }));
    huerfanas.forEach((h) => void actualizarFilaLocal(h.id, clave));
    editar((prev) => prev.map((x) => (x.key === key ? { ...x, pendientes: [...x.pendientes, ...items] } : x)));
    setHuerfanas([]);
    if (f.id) setDisparo((d) => d + 1);
  }

  function descartarHuerfanas() {
    if (!window.confirm(`¿Descartar ${huerfanas.length === 1 ? "esta foto" : `estas ${huerfanas.length} fotos`}? Se borran de este equipo y no se pueden recuperar.`)) return;
    huerfanas.forEach((h) => {
      URL.revokeObjectURL(h.url);
      void borrarFotoLocal(h.id);
    });
    setHuerfanas([]);
  }

  // Las fotos de un ítem nuevo esperan en el equipo y se suben solas cuando el ítem se guarda (borrador automático o botón).
  function agregarPendientes(key: string, items: FotoPendiente[]) {
    editar((prev) => prev.map((f) => (f.key === key ? { ...f, pendientes: [...f.pendientes, ...items] } : f)));
  }

  function quitarPendiente(key: string, id: string) {
    const p = filasRef.current.find((f) => f.key === key)?.pendientes.find((x) => x.id === id);
    if (p) URL.revokeObjectURL(p.url);
    void borrarFotoLocal(id);
    editar((prev) => prev.map((f) => (f.key === key ? { ...f, pendientes: f.pendientes.filter((x) => x.id !== id) } : f)));
  }

  function setFotos(key: string, fotos: FotoFila[]) {
    setFilas((prev) => prev.map((f) => (f.key === key ? { ...f, fotos } : f)));
  }

  const entero = (s: string) => {
    const n = num(s) ?? 0;
    return Number.isFinite(n) ? n : 0;
  };
  const piezasTanda = (f: FilaForm) => f.pedidos.reduce((s, p) => s + entero(p.cantidad_piezas), 0);

  // Piezas ya tipeadas en esta planilla (registros Pedido, guardadas o no) para un pedido, sin contar la línea `excepto`.
  const tipeadasDe = (codigo: string, excepto?: string) =>
    filas.reduce((s, f) => {
      if (f.tipo !== "PEDIDO") return s;
      if (esPvc) return s + f.pedidos.reduce((t, p) => (p.key !== excepto && p.pedido_codigo === codigo ? t + entero(p.cantidad_piezas) : t), 0);
      return f.key !== excepto && f.pedido_codigo === codigo ? s + entero(f.cantidad_piezas) : s;
    }, 0);
  // Lo máximo que se puede cargar en una línea: lo que queda del pedido menos lo tipeado en las demás. undefined = todavía no se sabe.
  const maxDe = (codigo: string, excepto: string): number | undefined => {
    const t = topes[codigo];
    return t ? Math.max(0, t.restante - tipeadasDe(codigo, excepto)) : undefined;
  };

  // Elige el pedido de una fila (Lijado/Encolado) o de una línea de PVC (`pkey`) y ajusta la cantidad al tope.
  function elegirPedido(key: string, pkey: string | null, e: PedidoElegido) {
    const tope = e.tope;
    if (tope) setTopes((prev) => ({ ...prev, [e.codigo]: { total: tope.total, cargado: tope.cargado, restante: tope.restante } }));
    if (e.referencia) setReferencias((prev) => ({ ...prev, [e.codigo]: e.referencia as string }));
    const max = tope ? Math.max(0, tope.restante - tipeadasDe(e.codigo, pkey ?? key)) : undefined;
    const ajustar = (v: string) => (max !== undefined && entero(v) > max ? String(max) : v);
    editar((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        if (pkey === null) return { ...f, pedido_codigo: e.codigo, cantidad_piezas: ajustar(f.cantidad_piezas) };
        return { ...f, pedidos: f.pedidos.map((p) => (p.key === pkey ? { ...p, pedido_codigo: e.codigo, cantidad_piezas: ajustar(p.cantidad_piezas) } : p)) };
      }),
    );
  }

  // Cambia el tipo de un registro. Se borra el código elegido (cada tipo lo elige distinto); se conservan horas, observaciones y cantidad.
  function cambiarTipo(f: FilaForm, tipo: TipoRegistro) {
    setCambiandoTipo(null);
    if (f.tipo === tipo) return;
    const tieneCodigo = f.pedido_codigo !== "" || f.pedidos.some((p) => p.pedido_codigo !== "");
    if (f.tipo && tieneCodigo && !window.confirm(`Al pasar a «${ETIQUETA_TIPO[tipo]}» se borra el pedido o código que ya cargaste en este ${esPvc ? "grupo de mesas" : "ítem"}. ¿Cambiar el tipo?`)) return;
    editar((prev) =>
      prev.map((x) => {
        if (x.key !== f.key) return x;
        const unica = tipo === "MUESTRAS" || tipo === "CANTOS";
        const total = x.pedidos.reduce((s, p) => s + entero(p.cantidad_piezas), 0);
        const base: FilaForm = { ...x, tipo, pedido_codigo: "", cantidad_piezas: tipo === "CANTOS" ? "" : x.cantidad_piezas };
        if (!esPvc) return base;
        const lineas = unica
          ? [{ ...(x.pedidos[0] ?? pedidoVacio()), pedido_codigo: "", cantidad_piezas: tipo === "CANTOS" || total === 0 ? "" : String(total) }]
          : x.pedidos.map((p) => ({ ...p, pedido_codigo: "" }));
        return { ...base, pedidos: lineas, ...(tipo === "CANTOS" ? { mesa_tamano: "" as const, mesa_cantidad: "" } : {}) };
      }),
    );
  }

  /** Control del código de un registro según su tipo. `pkey` = línea de PVC (null en Lijado/Encolado). */
  function controlCodigo(f: FilaForm, pkey: string | null, codigo: string, etiqueta: string) {
    const cambiar = (v: string) => (pkey === null ? setCampo(f.key, "pedido_codigo", v) : setPedido(f.key, pkey, "pedido_codigo", v));
    switch (f.tipo) {
      case "PEDIDO":
      case "REPROCESO":
        return (
          <SelectorPedido
            modo={f.tipo === "PEDIDO" ? "termolaminado" : "vigentes"}
            estacion={estacion}
            planillaId={planillaId}
            valor={codigo}
            referencia={referencias[codigo]}
            tipeadas={(c) => tipeadasDe(c, pkey ?? f.key)}
            onElegir={(e) => elegirPedido(f.key, pkey, e)}
            etiqueta={etiqueta}
          />
        );
      case "RECLAMO":
        return <ReclamoInput valor={codigo} onChange={cambiar} />;
      case "CANTOS":
        return (
          <Input
            value={codigo}
            onChange={(e) => cambiar(e.target.value.replace(/\s/g, "").toUpperCase())}
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="Ej. 26-02689"
            aria-label={etiqueta}
            className="h-11"
          />
        );
      default:
        return (
          <Input
            value={codigo}
            onChange={(e) => (pkey === null ? onPedido(f.key, e.target.value) : cambiar(e.target.value.replace(/\s/g, "").toUpperCase()))}
            list="sugerencias-pedidos"
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="Ej. 26-02689"
            aria-label={etiqueta}
            className="h-11"
          />
        );
    }
  }

  /** Cantidad de una línea. En un registro Pedido no deja escribir más de lo que queda y muestra el contador «Quedan N de M». */
  function controlCantidad(f: FilaForm, pkey: string | null, codigo: string, valor: string, onChange: (v: string) => void) {
    if (f.tipo !== "PEDIDO") return <NumeroInput valor={valor} onChange={onChange} />;
    const t = codigo ? topes[codigo] : undefined;
    const max = codigo ? maxDe(codigo, pkey ?? f.key) : undefined;
    const pasado = max !== undefined && entero(valor) > max;
    return (
      <>
        <NumeroInput
          valor={valor}
          onChange={onChange}
          max={max}
          disabled={!codigo || t === null || !(codigo in topes)}
          placeholder={!codigo ? "Elegí el pedido" : max !== undefined ? `Máx. ${max}` : ""}
        />
        {codigo && t === null && <ContadorTexto mal>Ese pedido no está cargado en la app o no tiene piezas a termolaminar; pedí que carguen la orden.</ContadorTexto>}
        {codigo && t && (
          <ContadorTexto mal={pasado || max === 0}>
            {max === 0 ? "No quedan piezas de este pedido" : `Quedan ${max} de ${t.total}`}
            {pasado && " · la cantidad supera lo que queda"}
          </ContadorTexto>
        )}
      </>
    );
  }
  // Totales del día. En PVC: mesas chicas, mesas grandes y piezas (suma de los pedidos de todas las tandas).
  const total = filas.reduce((s, f) => s + (esPvc ? piezasTanda(f) : entero(f.cantidad_piezas)), 0);
  const mesasChicas = filas.reduce((s, f) => s + (f.mesa_tamano === "CHICA" ? entero(f.mesa_cantidad) : 0), 0);
  const mesasGrandes = filas.reduce((s, f) => s + (f.mesa_tamano === "GRANDE" ? entero(f.mesa_cantidad) : 0), 0);
  const guardada = estado === "GUARDADA";
  // Los nombres viejos sin usuario (planillas anteriores a esta función) quedan como historia: se ven, no se tocan.
  const historicos = operarios.filter((o) => o.usuario_id === null);
  const bloqueadoPorId = new Map(operarios.filter((o) => o.usuario_id !== null).map((o) => [o.usuario_id, o.bloqueado] as const));
  const hayBloqueados = operarios.some((o) => o.bloqueado);
  const sinPersonas = disponibles.length === 0 && historicos.length === 0;

  return (
    <div className="flex flex-col gap-5 lg:gap-3">
      {/* Vertical: fecha y estado arriba, operarios abajo. Apaisado (lg): todo en una sola fila baja. */}
      <div className="grid grid-cols-[auto_1fr] items-end gap-x-4 gap-y-4 rounded-lg border p-4 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-y-0 lg:px-3 lg:py-2">
        <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2">
          <label htmlFor="planilla-fecha" className="text-sm font-medium">
            Fecha
          </label>
          <Input
            id="planilla-fecha"
            type="date"
            value={fecha}
            onChange={(e) => void cambiarFecha(e.target.value)}
            className="h-11 w-44 lg:h-10"
          />
        </div>
        <div
          role="group"
          aria-labelledby="planilla-operarios"
          className="col-span-2 row-start-2 flex min-w-0 flex-col gap-1 text-sm lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2"
        >
          <span id="planilla-operarios" className="font-medium">
            Operarios
          </span>
          {sinPersonas ? (
            <span className="text-muted-foreground">
              La estación «{inicial.estacion_trabajo.nombre}» todavía no tiene operarios. Pedile a técnica que asigne personas a la estación (Termolaminado &gt; Configurar).
            </span>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {disponibles.map((o) => {
                  const marcado = bloqueadoPorId.has(o.usuario_id);
                  const fijo = marcado && bloqueadoPorId.get(o.usuario_id) === true && !puedeCambiarBloqueados;
                  return (
                    <button
                      key={o.usuario_id}
                      type="button"
                      role="checkbox"
                      aria-checked={marcado}
                      aria-disabled={fijo || undefined}
                      title={fijo ? "Ya figura en esta planilla: no se puede quitar" : undefined}
                      onClick={() => alternarOperario(o)}
                      className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-5 text-base font-medium transition lg:h-9 lg:px-4 lg:text-sm ${
                        marcado ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
                      } ${fijo ? "cursor-not-allowed opacity-90" : "active:scale-[0.98]"}`}
                    >
                      {fijo ? <LockIcon className="size-4" aria-hidden /> : marcado && <CheckIcon className="size-4" aria-hidden />} {o.nombre}
                      {fijo && <span className="sr-only"> (bloqueado: ya figura en la planilla)</span>}
                    </button>
                  );
                })}
                {historicos.map((o) => (
                  <span
                    key={`h-${o.nombre}`}
                    title="Nombre de una planilla anterior: queda como historia"
                    className="inline-flex h-11 items-center gap-1.5 rounded-full border border-primary bg-primary px-5 text-base font-medium text-primary-foreground opacity-90 lg:h-9 lg:px-4 lg:text-sm"
                  >
                    <LockIcon className="size-4" aria-hidden /> {o.nombre}
                  </span>
                ))}
              </div>
              {hayBloqueados && !puedeCambiarBloqueados && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <LockIcon className="size-3" aria-hidden /> Los operarios con candado ya figuran en la planilla y no se pueden quitar.
                </span>
              )}
              {puedeCambiarBloqueados && <span className="text-xs text-muted-foreground">Como técnica podés cambiar todos los operarios, también los bloqueados.</span>}
            </>
          )}
          {!sinPersonas && <span className="text-xs text-muted-foreground lg:hidden">Tocá los operarios que trabajaron en esta planilla.</span>}
        </div>
        <div className="col-start-2 row-start-1 flex flex-col items-end gap-1 text-right text-sm lg:col-start-3 lg:gap-0.5">
          <Badge variant={guardada ? "default" : "secondary"}>{guardada ? "Guardada" : "Borrador"}</Badge>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {guardando ? (
              "Guardando…"
            ) : sucio ? (
              guardada ? (
                "Cambios sin guardar"
              ) : (
                "Se guarda sola en un momento…"
              )
            ) : actualizadaEn ? (
              <>
                {guardada ? "Guardada" : "Borrador guardado"} {fechaHora.format(new Date(actualizadaEn))}
                {modificadaPor ? ` · ${modificadaPor}` : ""}
              </>
            ) : (
              "Todavía no se guardó nada."
            )}
          </span>
        </div>
      </div>

      {guardada && (
        <p className="rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          Esta planilla ya está guardada. Podés corregirla y tocar <strong>Guardar cambios</strong>: se conserva la versión anterior
          {versiones > 0 && planillaId ? (
            <>
              {" "}
              (hay {versiones} corrección{versiones === 1 ? "" : "es"} previa{versiones === 1 ? "" : "s"};{" "}
              <Link className="underline" href={`/planillas/detalle/${planillaId}`} onClick={(e) => !confirmarSalida() && e.preventDefault()}>
                ver historial
              </Link>
              )
            </>
          ) : (
            "."
          )}
        </p>
      )}

      <datalist id="sugerencias-pedidos">
        {sugerencias.map((s) => (
          <option key={s.codigo} value={s.codigo} label={s.referencia ?? undefined} />
        ))}
      </datalist>
      <datalist id="sugerencias-colores">
        {colores.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {esPvc && (
        <dl className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/40 p-3 text-center" aria-label="Totales del día">
          <div className="flex flex-col">
            <dt className="text-xs text-muted-foreground">Mesas chicas</dt>
            <dd className="text-2xl font-semibold tabular-nums">{mesasChicas}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-muted-foreground">Mesas grandes</dt>
            <dd className="text-2xl font-semibold tabular-nums">{mesasGrandes}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-muted-foreground">Piezas</dt>
            <dd className="text-2xl font-semibold tabular-nums">{total}</dd>
          </div>
        </dl>
      )}

      {nPendientes > 0 && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          <span>
            <strong>{nPendientes === 1 ? "1 foto sin subir" : `${nPendientes} fotos sin subir`}.</strong> Quedan guardadas en este equipo hasta que se suban.
          </span>
          <Button type="button" variant="outline" className="h-11 px-4" disabled={guardando} onClick={() => setDisparo((d) => d + 1)}>
            Reintentar
          </Button>
        </div>
      )}

      {huerfanas.length > 0 && (
        <div role="group" aria-label="Fotos de un registro sin guardar" className="flex flex-col gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          <strong>
            {huerfanas.length === 1 ? "1 foto de un registro que no llegó a guardarse" : `${huerfanas.length} fotos de un registro que no llegaron a guardarse`}
          </strong>
          <ul className="flex flex-wrap gap-2">
            {huerfanas.map((h) => (
              <li key={h.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local */}
                <img src={h.url} alt="Foto recuperada" className="size-16 rounded-md border object-cover" />
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={destinoHuerfanas}
              onChange={(e) => setDestinoHuerfanas(e.target.value)}
              aria-label="Registro al que asignar las fotos"
              className="h-11 rounded-lg border border-input bg-background px-3"
            >
              <option value="">Elegí un registro…</option>
              {filas.map((f, i) => (f.tipo ? <option key={f.key} value={f.key}>{`${esPvc ? "Registro" : "Ítem"} ${i + 1}`}</option> : null))}
            </select>
            <Button type="button" variant="outline" className="h-11 px-4" disabled={!destinoHuerfanas} onClick={() => asignarHuerfanas(destinoHuerfanas)}>
              Asignar
            </Button>
            <Button type="button" variant="ghost" className="h-11 px-4" onClick={descartarHuerfanas}>
              Descartar
            </Button>
          </div>
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {/* eslint-disable-next-line react-hooks/refs -- los controles solo tocan refs dentro de manejadores de eventos */}
        {filas.map((f, i) => {
          const t = f.tipo;
          const unica = t === "MUESTRAS" || t === "CANTOS"; // en PVC: una sola línea (cantidad o código)
          const l0 = f.pedidos[0] ?? pedidoVacio();
          const mostrarPedidos = esPvc && !unica;
          const etiquetaCodigo = t === "RECLAMO" ? "Código del reclamo" : t === "CANTOS" ? "Código de pedido" : t === "REPROCESO" ? "Pedido a reprocesar" : "N° de pedido";
          return (
            <li key={f.key} className="flex flex-col gap-3 rounded-lg border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {esPvc ? "Registro" : "Ítem"} {i + 1}
                  <EtiquetaTipo tipo={t} />
                  {esPvc && t && t !== "CANTOS" && (
                    <span className="font-normal text-muted-foreground">
                      · {piezasTanda(f)} pieza{piezasTanda(f) === 1 ? "" : "s"}
                    </span>
                  )}
                </span>
                <div className="flex gap-1">
                  {t && t !== "ANTERIOR" && (
                    <Button type="button" variant="outline" size="sm" className="h-11 lg:h-9" aria-expanded={cambiandoTipo === f.key} onClick={() => setCambiandoTipo(cambiandoTipo === f.key ? null : f.key)}>
                      Cambiar tipo
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" className="h-11 lg:h-9" onClick={() => quitar(f)} aria-label={`Quitar ${esPvc ? "registro" : "ítem"} ${i + 1}`}>
                    <Trash2Icon /> Quitar
                  </Button>
                </div>
              </div>

              {(!t || cambiandoTipo === f.key) && <ElegirTipo actual={t} onElegir={(nuevo) => cambiarTipo(f, nuevo)} />}

              {t && esPvc && (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Campo etiqueta="Hora inicio">
                      <HoraInput valor={f.hora_inicio} onChange={(v) => setCampo(f.key, "hora_inicio", v)} />
                    </Campo>
                    <Campo etiqueta="Hora fin">
                      <HoraInput valor={f.hora_fin} onChange={(v) => setCampo(f.key, "hora_fin", v)} />
                    </Campo>
                  </div>

                  {t !== "CANTOS" && (
                    <div className="flex flex-col gap-1 text-sm">
                      <span id={`${f.key}-mesa`} className="font-medium">
                        Mesas armadas
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <div role="radiogroup" aria-labelledby={`${f.key}-mesa`} className="flex gap-2">
                          {(["CHICA", "GRANDE"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              role="radio"
                              aria-checked={f.mesa_tamano === m}
                              onClick={() => editar((prev) => prev.map((x) => (x.key === f.key ? { ...x, mesa_tamano: m } : x)))}
                              className={`inline-flex h-12 min-w-32 items-center justify-center rounded-lg border px-5 text-base font-medium transition active:scale-[0.98] ${
                                f.mesa_tamano === m ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
                              }`}
                            >
                              {f.mesa_tamano === m && <CheckIcon className="mr-1.5 size-4" aria-hidden />}
                              {m === "CHICA" ? "Mesa chica" : "Mesa grande"}
                            </button>
                          ))}
                        </div>
                        <label className="flex items-center gap-2">
                          <span className="font-medium">Cantidad</span>
                          <Input
                            value={f.mesa_cantidad}
                            onChange={(e) => setCampo(f.key, "mesa_cantidad", e.target.value.replace(/\D/g, "").slice(0, 4))}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label="Cantidad de mesas"
                            placeholder="Ej. 3"
                            className="h-12 w-24 text-center text-lg font-medium tabular-nums"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {t === "MUESTRAS" && (
                    <Campo etiqueta="Cantidad de piezas (muestras)" className="max-w-56">
                      <NumeroInput valor={l0.cantidad_piezas} onChange={(v) => setPedido(f.key, l0.key, "cantidad_piezas", v)} />
                    </Campo>
                  )}

                  {t === "CANTOS" && (
                    <CampoSimple etiqueta="Código de pedido (cantos)" className="max-w-72">
                      {controlCodigo(f, l0.key, l0.pedido_codigo, etiquetaCodigo)}
                    </CampoSimple>
                  )}

                  {mostrarPedidos && (
                    <div className="flex flex-col gap-2 rounded-md border bg-muted/20 p-3">
                      <span className="text-sm font-medium">Pedidos del registro (piezas de cada pedido en este registro)</span>
                      <ul className="flex flex-col gap-2">
                        {f.pedidos.map((p, j) => (
                          <li key={p.key} className="flex flex-col gap-1">
                            <div className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
                              <CampoSimple etiqueta={j === 0 ? etiquetaCodigo : `${etiquetaCodigo} ${j + 1}`}>{controlCodigo(f, p.key, p.pedido_codigo, `${etiquetaCodigo} ${j + 1}`)}</CampoSimple>
                              <CampoSimple etiqueta="Piezas">{controlCantidad(f, p.key, p.pedido_codigo, p.cantidad_piezas, (v) => setPedido(f.key, p.key, "cantidad_piezas", v))}</CampoSimple>
                              <Button
                                type="button"
                                variant="outline"
                                className="size-11 p-0"
                                onClick={() => quitarPedido(f.key, p.key)}
                                aria-label={`Quitar pedido ${j + 1} del registro ${i + 1}`}
                                title="Quitar pedido"
                              >
                                <XIcon />
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button type="button" variant="outline" className="h-11 px-4" disabled={f.pedidos.length >= MAX_PEDIDOS} onClick={() => agregarPedido(f.key)}>
                          <PlusIcon /> Agregar pedido
                        </Button>
                        <span className="text-sm text-muted-foreground">
                          Total del registro: <strong className="text-foreground">{piezasTanda(f)}</strong> pieza{piezasTanda(f) === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                    {t !== "CANTOS" && (
                      <>
                        <Campo etiqueta="Color (código)" className="col-span-2 lg:col-span-2">
                          <Input
                            value={f.colores}
                            onChange={(e) => setCampo(f.key, "colores", e.target.value.toUpperCase().replace(/\./g, ""))}
                            list="sugerencias-colores"
                            maxLength={30}
                            autoComplete="off"
                            autoCapitalize="characters"
                            placeholder="Ej. NM"
                            className="h-11"
                          />
                        </Campo>
                        {t !== "MUESTRAS" && (
                          <>
                            <Campo etiqueta="Colocación PVC" className="col-span-2 lg:col-span-2">
                              <Input value={f.colocacion_pvc} onChange={(e) => setCampo(f.key, "colocacion_pvc", e.target.value)} maxLength={200} autoComplete="off" className="h-11" />
                            </Campo>
                            <Campo etiqueta="Corte y perfilado" className="col-span-2 lg:col-span-2">
                              <Input value={f.perfilado} onChange={(e) => setCampo(f.key, "perfilado", e.target.value)} maxLength={200} autoComplete="off" className="h-11" />
                            </Campo>
                          </>
                        )}
                      </>
                    )}
                    <Campo etiqueta="Observaciones" className="col-span-2 lg:col-span-6">
                      <Input value={f.observaciones} onChange={(e) => setCampo(f.key, "observaciones", e.target.value)} maxLength={500} autoComplete="off" className="h-11" />
                    </Campo>
                  </div>

                  <FotosFila
                    filaId={f.id}
                    planillaClave={planillaClave}
                    filaClave={f.id ?? `${SESION}:${f.key}`}
                    onSubiendo={(d) => void (subiendoRef.current += d)}
                    fotos={f.fotos}
                    pendientes={f.pendientes}
                    onCambio={(fotos) => setFotos(f.key, fotos)}
                    onAgregarPendientes={(items) => agregarPendientes(f.key, items)}
                    onQuitarPendiente={(id) => quitarPendiente(f.key, id)}
                  />
                </>
              )}

              {t && !esPvc && (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                  {t !== "MUESTRAS" && (
                    <CampoSimple etiqueta={etiquetaCodigo} className="col-span-2 lg:col-span-2">
                      {controlCodigo(f, null, f.pedido_codigo, etiquetaCodigo)}
                    </CampoSimple>
                  )}
                  <Campo etiqueta="Hora inicio">
                    <HoraInput valor={f.hora_inicio} onChange={(v) => setCampo(f.key, "hora_inicio", v)} />
                  </Campo>
                  <Campo etiqueta="Hora fin">
                    <HoraInput valor={f.hora_fin} onChange={(v) => setCampo(f.key, "hora_fin", v)} />
                  </Campo>
                  {t !== "CANTOS" && (
                    <CampoSimple etiqueta={t === "MUESTRAS" ? "Cantidad de piezas (muestras)" : "Cantidad de piezas"} className="col-span-2 lg:col-span-2">
                      {controlCantidad(f, null, f.pedido_codigo, f.cantidad_piezas, (v) => setCampo(f.key, "cantidad_piezas", v))}
                    </CampoSimple>
                  )}
                  <Campo etiqueta="Observaciones" className="col-span-2 lg:col-span-6">
                    <Input value={f.observaciones} onChange={(e) => setCampo(f.key, "observaciones", e.target.value)} maxLength={500} autoComplete="off" className="h-11" />
                  </Campo>
                </div>
              )}

              {erroresFila[f.key] && (
                <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {erroresFila[f.key]}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" className="h-11 px-4" onClick={() => editar((prev) => [...prev, vacia()])}>
          <PlusIcon /> {esPvc ? "Agregar registro" : "Agregar ítem"}
        </Button>
        <span className="text-sm text-muted-foreground">
          {esPvc ? (
            <>
              {filas.length} registro{filas.length === 1 ? "" : "s"} · {mesasChicas + mesasGrandes} mesa{mesasChicas + mesasGrandes === 1 ? "" : "s"} · {total} pieza{total === 1 ? "" : "s"}
            </>
          ) : (
            <>
              {filas.length} ítem{filas.length === 1 ? "" : "s"} · {total} pieza{total === 1 ? "" : "s"}
            </>
          )}
        </span>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Dialog open={aviso !== null} onOpenChange={(abierto) => !abierto && setAviso(null)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{aviso?.titulo}</DialogTitle>
            <DialogDescription>{aviso?.mensaje}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            {aviso?.recargar && (
              <Button type="button" onClick={recargar}>
                Recargar
              </Button>
            )}
            <Button type="button" variant={aviso?.recargar ? "outline" : "default"} onClick={() => setAviso(null)}>
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!guardada && (
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          <ClockIcon className="size-4" /> Mientras no la guardes queda como borrador ({ETIQUETA_ESTACION[estacion]} del {fechaCorta(fecha)}).
        </span>
      )}

      {/* Flota en la esquina inferior derecha mientras el formulario está en pantalla (sticky: no sale del área del formulario). */}
      <div className="pointer-events-none sticky bottom-4 z-20 self-end">
        <Button
          type="button"
          className="pointer-events-auto h-12 px-6 text-base shadow-lg"
          disabled={guardando || (guardada && !sucio && !hayPendientes)}
          onClick={() => void cerrar()}
        >
          {guardando ? <LoadingDots /> : <CheckCircle2Icon />} {guardada ? "Guardar cambios" : "Guardar planilla"}
        </Button>
      </div>
    </div>
  );
}

function Campo({ etiqueta, className, children }: { etiqueta: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className ?? ""}`}>
      <span className="font-medium">{etiqueta}</span>
      {children}
    </label>
  );
}

/** Cantidad entera. Con `max` no deja escribir más que eso (se corta al máximo). */
function NumeroInput({ valor, onChange, max, disabled, placeholder }: { valor: string; onChange: (v: string) => void; max?: number; disabled?: boolean; placeholder?: string }) {
  return (
    <Input
      value={valor}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, "").slice(0, 6).replace(/^0+(?=\d)/, "");
        onChange(max !== undefined && v !== "" && Number(v) > max ? String(max) : v);
      }}
      inputMode="numeric"
      autoComplete="off"
      disabled={disabled}
      placeholder={placeholder}
      className="h-11"
    />
  );
}

function HoraInput({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const [tocado, setTocado] = useState(false);
  const invalida = tocado && valor !== "" && !HORA_VALIDA.test(valor);
  return (
    <div className="flex gap-1">
      <Input
        value={valor}
        onChange={(e) => onChange(formatearHora(e.target.value))}
        onBlur={() => setTocado(true)}
        inputMode="numeric"
        placeholder="HH:MM"
        maxLength={5}
        autoComplete="off"
        aria-invalid={invalida}
        aria-label="Hora (24 h)"
        className="h-11 min-w-0 text-center text-lg font-medium tabular-nums"
      />
      <Button
        type="button"
        variant="outline"
        className="h-11 shrink-0 px-3 text-sm lg:px-0 lg:w-11"
        onClick={() => onChange(ahora())}
        aria-label="Poner la hora actual"
        title="Poner la hora actual"
      >
        <ClockIcon className="hidden lg:block" />
        <span className="lg:hidden">Ahora</span>
      </Button>
    </div>
  );
}

function ContadorTexto({ mal, children }: { mal?: boolean; children: React.ReactNode }) {
  return <span className={`text-xs font-medium ${mal ? "text-destructive" : "text-muted-foreground"}`}>{children}</span>;
}

/** Código de un reclamo: «HT-» ya puesto y solo números (queda siempre con el formato HT-1234). */
function ReclamoInput({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const digitos = digitosDeReclamo(valor);
  return (
    <div className="flex h-11 items-center rounded-lg border border-input bg-background pl-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
      <span className="font-semibold text-muted-foreground" aria-hidden>
        HT-
      </span>
      <input
        value={digitos}
        onChange={(e) => onChange(codigoDeReclamo(digitosDeReclamo(e.target.value)))}
        inputMode="numeric"
        autoComplete="off"
        placeholder="1234"
        aria-label="Número del reclamo (después de HT-)"
        aria-invalid={valor !== "" && !esReclamoValido(valor)}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-base font-medium outline-none"
      />
    </div>
  );
}

/** Botones grandes para elegir el tipo de un registro. */
function ElegirTipo({ actual, onElegir }: { actual: TipoRegistro | null; onElegir: (t: TipoRegistro) => void }) {
  return (
    <div role="group" aria-label="Tipo de registro" className="flex flex-col gap-2 rounded-md border bg-muted/20 p-3">
      <span className="text-sm font-medium">{actual ? "Cambiar el tipo de registro" : "¿Qué tipo de registro es?"}</span>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {TIPOS_NUEVOS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={actual === t}
            onClick={() => onElegir(t)}
            className={`flex min-h-14 flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition active:scale-[0.98] ${
              actual === t ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
            }`}
          >
            <span className="text-base font-semibold">{ETIQUETA_TIPO[t]}</span>
            <span className={`text-xs ${actual === t ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{AYUDA_TIPO[t]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Como Campo pero con un div: para controles que llevan botones o varios elementos adentro. */
function CampoSimple({ etiqueta, className, children }: { etiqueta: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-1 text-sm ${className ?? ""}`}>
      <span className="font-medium">{etiqueta}</span>
      {children}
    </div>
  );
}
