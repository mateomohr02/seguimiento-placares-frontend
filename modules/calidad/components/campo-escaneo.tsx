"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ScanLineIcon } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";

// Campo para el lector USB (funciona como teclado): siempre enfocado, Tab del código QR se guarda como tabulación,
// Enter envía. Si llegan escaneos seguidos mientras se espera la respuesta, se encolan y se procesan de a uno.
const ES_CAMPO = "input, textarea, select, [contenteditable='true']";
const hayDialogoAbierto = () => document.querySelector("[role='dialog']") !== null;

export function CampoEscaneo({ onEscanear }: { onEscanear: (codigo: string) => Promise<void> }) {
  const [valor, setValor] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [enfocado, setEnfocado] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cola = useRef<string[]>([]);
  const procesando = useRef(false);
  const alEscanear = useRef(onEscanear);
  useEffect(() => {
    alEscanear.current = onEscanear;
  });

  const enfocar = useCallback(() => input.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    enfocar();
    // Si la persona toca un botón o el fondo, el foco vuelve solo; en otro campo (motivo, reclamo…) o con un diálogo abierto, se respeta.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || hayDialogoAbierto()) return;
      const a = document.activeElement;
      if (a !== input.current && !(a instanceof HTMLElement && a.matches(ES_CAMPO))) enfocar();
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [enfocar]);

  async function procesar() {
    if (procesando.current) return;
    procesando.current = true;
    setOcupado(true);
    try {
      while (cola.current.length > 0) {
        const codigo = cola.current.shift() as string;
        await alEscanear.current(codigo);
      }
    } finally {
      procesando.current = false;
      setOcupado(false);
    }
  }

  function enviar() {
    const codigo = valor.trim();
    if (!codigo) return;
    setValor("");
    cola.current.push(codigo);
    void procesar();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="campo-escaneo" className="flex items-center gap-2 text-sm font-medium">
        <ScanLineIcon className="size-4" aria-hidden /> Escaneá la etiqueta del módulo
        <span className="font-normal text-muted-foreground" aria-live="polite">
          · {enfocado ? "Listo para escanear." : "Hacé clic en el campo para escanear."}
        </span>
      </label>
      <div className="relative">
        <Input
          ref={input}
          id="campo-escaneo"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey) {
              // El QR separa los campos con TAB: se guarda en el texto en vez de saltar de campo.
              e.preventDefault();
              setValor((v) => `${v}\t`);
            } else if (e.key === "Enter") {
              e.preventDefault();
              enviar();
            }
          }}
          onFocus={() => setEnfocado(true)}
          onBlur={() => {
            setEnfocado(false);
            // Si el foco no pasó a otro campo ni a un diálogo, vuelve acá.
            setTimeout(() => {
              const a = document.activeElement;
              if (!hayDialogoAbierto() && (a === document.body || a === null)) enfocar();
            }, 0);
          }}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Escaneá la etiqueta, o escribí pedido + ID del módulo (ej. TR-01358_001 10) y apretá Enter"
          className={cn("h-11 pr-12 text-lg md:text-lg", enfocado ? "border-primary ring-3 ring-primary/30" : "border-gold ring-3 ring-gold/40")}
        />
        {ocupado && (
          <span className="absolute inset-y-0 right-3 flex items-center" aria-hidden>
            <LoadingDots />
          </span>
        )}
      </div>
    </div>
  );
}
