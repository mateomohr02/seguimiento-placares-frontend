"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ScanLineIcon } from "lucide-react";
import { enc, llamar, type Resultado } from "../lib/cliente";
import type { AvanceDTO, ControlDTO, EscaneoDTO } from "../types/calidad.types";
import { CampoEscaneo } from "./campo-escaneo";
import { DetallePedido } from "./detalle-pedido";
import { HistorialCalidad } from "./historial-calidad";
import { useHistorialCalidad } from "../hooks/use-historial-calidad";
import { DialogoCancelar, DialogoRevisionFinal } from "./dialogos";
import { PanelEscaneo, type ErrorEscaneo } from "./panel-escaneo";

function mensajeDeError(r: Extract<Resultado<unknown>, { ok: false }>): string {
  const motivo = (r.data as { motivo?: string } | undefined)?.motivo;
  if (r.status === 422 || motivo === "CODIGO_INVALIDO")
    return "No se pudo leer el código. Escaneá de nuevo, o escribí el pedido y el ID del módulo (ej. TR-01358_001 10).";
  if (r.status === 404)
    return r.message || "No se encontró ese módulo ni esa pieza.";
  if (r.status === 403) return "No tenés permiso para cargar en esta estación.";
  return r.message;
}

// Vista de escaneo en vivo (diseño.md §23.11 punto 4): campo siempre enfocado, atrás el pedido del último escaneo y,
// superpuesto a la derecha, el detalle del módulo recién escaneado.
export function EscaneoVivo({
  estacionId,
  fecha,
  hoy,
  nombreEstacion,
  puedeElegirEstacion,
}: {
  estacionId: string;
  fecha: string;
  hoy: string;
  nombreEstacion: string;
  puedeElegirEstacion: boolean;
}) {
  const historial = useHistorialCalidad();
  const { recargar: recargarHistorial } = historial;
  const [escaneo, setEscaneo] = useState<EscaneoDTO | null>(null);
  const [error, setError] = useState<ErrorEscaneo | null>(null);
  const [cancelando, setCancelando] = useState<ControlDTO | null>(null);
  const [revision, setRevision] = useState<AvanceDTO | null>(null);

  const escanear = useCallback(
    async (codigo: string) => {
      const r = await llamar<EscaneoDTO>(
        `partes/${enc(estacionId)}/${enc(fecha)}/escanear`,
        "POST",
        { codigo },
      );
      if (!r.ok) {
        // El pedido anterior queda de fondo; el panel muestra el error.
        setError({ codigo, mensaje: mensajeDeError(r) });
        return;
      }
      setError(null);
      setEscaneo(r.data);
      void recargarHistorial();
      if (r.data.resultado === "CONTROLADO" && r.data.avance?.proponer_terminar)
        setRevision(r.data.avance);
    },
    [estacionId, fecha, recargarHistorial],
  );

  const refrescarAvance = useCallback(async (codigo: string) => {
    const r = await llamar<AvanceDTO>(`pedidos/${enc(codigo)}/avance`);
    if (r.ok)
      setEscaneo((e) =>
        e && e.control.pedido_codigo === codigo ? { ...e, avance: r.data } : e,
      );
  }, []);

  const avance = escaneo?.avance ?? null;
  const rutaParte = `/calidad/${enc(estacionId)}${fecha !== hoy ? `?fecha=${fecha}` : ""}`;

  return (
    <div className="flex h-[calc(100dvh-var(--barra-h))] min-h-0 flex-col gap-2 px-4 py-2">
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <ScanLineIcon className="size-5" aria-hidden /> Escanear —{" "}
          {nombreEstacion}
        </h1>
        <p className="flex flex-wrap items-center gap-x-4 text-sm">
          <Link
            href={rutaParte}
            className="font-medium underline underline-offset-4"
          >
            Ver el Parte Diario
          </Link>
          <HistorialCalidad items={historial.items} />
          {puedeElegirEstacion && (
            <Link
              href="/calidad?elegir=1"
              className="text-muted-foreground underline underline-offset-4"
            >
              Cambiar de estación
            </Link>
          )}
        </p>
      </div>
      {fecha !== hoy && (
        <p
          role="status"
          className="shrink-0 rounded-lg border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm font-medium"
        >
          Estás cargando el parte del {fecha.split("-").reverse().join("/")}, no
          el de hoy.
        </p>
      )}

      <div className="shrink-0">
        <CampoEscaneo onEscanear={escanear} />
      </div>

      {/* Dos columnas desde lg: a la izquierda el módulo escaneado con su partida (lo que más se mira), a la derecha el pedido.
          En pantallas angostas, una debajo de la otra. */}
      <div className="grid min-h-0 flex-1 gap-3 max-lg:overflow-y-auto lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-h-0 max-lg:min-h-80">
          <PanelEscaneo
            escaneo={escaneo}
            error={error}
            puedeCargar
            onCancelar={setCancelando}
          />
        </div>
        <div className="min-h-0 rounded-xl border bg-card p-3">
          {avance ? (
            <DetallePedido
              avance={avance}
              ultimoIdEscena={escaneo?.control.id_escena ?? null}
              puedeCargar
              onRevisar={setRevision}
            />
          ) : (
            <p className="text-base text-muted-foreground">
              {escaneo
                ? "El pedido todavía no está cargado en la app: no se puede mostrar la modulación. El control quedó registrado igual."
                : "Acá vas a ver el pedido del módulo escaneado: el contador, la modulación con lo que ya está controlado y los accesorios."}
            </p>
          )}
        </div>
      </div>

      <DialogoCancelar
        control={cancelando}
        onClose={() => setCancelando(null)}
        onHecho={(c) => {
          setCancelando(null);
          void historial.recargar();
          setEscaneo((e) =>
            e && e.control.id === c.id ? { ...e, control: c } : e,
          );
          void refrescarAvance(c.pedido_codigo);
        }}
      />
      <DialogoRevisionFinal
        avance={revision}
        estacionId={estacionId}
        fecha={fecha}
        onClose={() => setRevision(null)}
        onConfirmado={(t) => {
          setRevision(null);
          void refrescarAvance(t.pedido_codigo);
        }}
      />
    </div>
  );
}
