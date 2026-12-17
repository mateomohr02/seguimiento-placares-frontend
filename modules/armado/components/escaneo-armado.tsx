"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { CambiarEstacion, ENLACE_ENCABEZADO, EncabezadoPlanilla } from "@/components/encabezado-planilla";
import { Button } from "@/components/ui/button";
import { enc, llamar, type Resultado } from "../lib/cliente";
import { ETIQUETA_TIPO_REGISTRO } from "../lib/formato";
import type { ArmadoAvanceDTO, ArmadoEscaneoDTO, RegistroDTO, TipoRegistro } from "../types/armado.types";
import { DialogoCancelarRegistro } from "./dialogo-cancelar-registro";
import { EntradaCodigo } from "./entrada-codigo";
import { FormOtro } from "./form-otro";
import { FormReclamo } from "./form-reclamo";
import { HistorialArmado, useHistorialArmado } from "./historial-armado";
import { RegistroReproceso } from "./registro-reproceso";
import { TarjetaModulo, type ErrorEscaneoArmado } from "./tarjeta-modulo";

const TIPOS: TipoRegistro[] = ["NORMAL", "REPROCESO", "RECLAMO", "OTRO"];

function mensajeDeError(r: Extract<Resultado<unknown>, { ok: false }>): string {
  const motivo = (r.data as { motivo?: string } | undefined)?.motivo;
  if (r.status === 422 || motivo === "CODIGO_INVALIDO") return "No se pudo leer el código. Escaneá de nuevo, o escribí el pedido y el ID del módulo (ej. TR-01358_001 10).";
  if (r.status === 404) return r.message || "No se encontró ese módulo ni esa pieza.";
  if (r.status === 403) return "No tenés permiso para cargar en esta estación.";
  return r.message;
}

// Vista de escaneo de Armado (diseño.md §24.6): tipo de registro, cámara con QR más código a mano, tarjeta del módulo e historial de 24 h.
export function EscaneoArmado({ estacionId, fecha, hoy, nombreEstacion, puedeElegirEstacion }: { estacionId: string; fecha: string; hoy: string; nombreEstacion: string; puedeElegirEstacion: boolean }) {
  const [tipo, setTipo] = useState<TipoRegistro>("NORMAL");
  const [escaneo, setEscaneo] = useState<ArmadoEscaneoDTO | null>(null);
  const [error, setError] = useState<ErrorEscaneoArmado | null>(null);
  const [cancelando, setCancelando] = useState<RegistroDTO | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [guardados, setGuardados] = useState(0);
  const enCurso = useRef(false);
  const historial = useHistorialArmado();
  const { recargar: recargarHistorial } = historial;

  const escanear = useCallback(
    async (codigo: string) => {
      if (enCurso.current) return;
      enCurso.current = true;
      setOcupado(true);
      const r = await llamar<ArmadoEscaneoDTO>(`partes/${enc(estacionId)}/${enc(fecha)}/escanear`, "POST", { codigo });
      enCurso.current = false;
      setOcupado(false);
      if (!r.ok) return setError({ codigo, mensaje: mensajeDeError(r) });
      setError(null);
      setEscaneo(r.data);
      void recargarHistorial();
    },
    [estacionId, fecha, recargarHistorial],
  );

  async function refrescarAvance(codigo: string) {
    const r = await llamar<ArmadoAvanceDTO>(`pedidos/${enc(codigo)}/avance`);
    if (r.ok) setEscaneo((e) => (e && e.modulo.pedido_codigo === codigo ? { ...e, avance: r.data } : e));
  }

  const rutaParte = `/armado/${enc(estacionId)}${fecha !== hoy ? `?fecha=${fecha}` : ""}`;
  const guardado = () => {
    setGuardados((n) => n + 1);
    void recargarHistorial();
  };

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-col gap-3 px-4 py-4">
      <EncabezadoPlanilla titulo={`Escanear — ${nombreEstacion}`}>
        <Link href={rutaParte} className={ENLACE_ENCABEZADO}>Ver el Parte Diario</Link>
        <HistorialArmado items={historial.items} />
        {puedeElegirEstacion && <CambiarEstacion href="/armado?elegir=1" />}
      </EncabezadoPlanilla>
      {fecha !== hoy && (
        <p role="status" className="rounded-lg border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm font-medium">
          Estás cargando el parte del {fecha.split("-").reverse().join("/")}, no el de hoy.
        </p>
      )}

      <div role="radiogroup" aria-label="Tipo de registro" className="grid grid-cols-4 gap-2">
        {TIPOS.map((t) => (
          <Button key={t} type="button" role="radio" aria-checked={tipo === t} variant={tipo === t ? "default" : "outline"} className="h-11 px-2 text-base font-semibold" onClick={() => setTipo(t)}>
            {ETIQUETA_TIPO_REGISTRO[t]}
          </Button>
        ))}
      </div>
      {guardados > 0 && tipo !== "NORMAL" && <p role="status" className="text-sm font-medium">Guardados en esta pantalla: {guardados}.</p>}

      {tipo === "NORMAL" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <EntradaCodigo onCodigo={escanear} ocupado={ocupado} />
          <TarjetaModulo escaneo={escaneo} error={error} puedeCargar onCancelar={() => escaneo && setCancelando(escaneo.registro)} />
        </div>
      )}
      {tipo === "REPROCESO" && <RegistroReproceso estacionId={estacionId} fecha={fecha} onGuardado={guardado} />}
      {tipo === "RECLAMO" && <FormReclamo estacionId={estacionId} fecha={fecha} onGuardado={guardado} />}
      {tipo === "OTRO" && <FormOtro estacionId={estacionId} fecha={fecha} onGuardado={guardado} />}

      <DialogoCancelarRegistro
        registro={cancelando}
        onClose={() => setCancelando(null)}
        onHecho={(r) => {
          setCancelando(null);
          setEscaneo((e) => (e && e.registro.id === r.id ? { ...e, registro: r } : e));
          void recargarHistorial();
          if (r.pedido_codigo) void refrescarAvance(r.pedido_codigo);
        }}
      />
    </main>
  );
}
