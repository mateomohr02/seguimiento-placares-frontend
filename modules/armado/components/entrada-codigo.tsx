"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingDots } from "@/components/loading-dots";
import { LectorCamara } from "./lector-camara";

/** Cámara (QR de la etiqueta) más un campo para el código a mano: `pedido id` (ej. TR-01358_001 10). Los dos entregan el texto tal cual. */
export function EntradaCodigo({ onCodigo, ocupado }: { onCodigo: (codigo: string) => void | Promise<void>; ocupado: boolean }) {
  const [valor, setValor] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const codigo = valor.trim();
    if (!codigo || ocupado) return;
    setValor("");
    void onCodigo(codigo);
  }

  return (
    <div className="flex flex-col gap-3">
      <LectorCamara formatos={["qr_code"]} onDecoded={onCodigo} />
      <form onSubmit={enviar} className="flex flex-col gap-1.5">
        <label htmlFor="codigo-manual" className="text-sm font-medium">
          ¿La etiqueta no se lee? Escribí el pedido y el ID del módulo
        </label>
        <div className="flex gap-2">
          <Input
            id="codigo-manual"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="TR-01358_001 10"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 flex-1 text-lg md:text-lg"
          />
          <Button type="submit" className="h-12 px-5 text-base" disabled={ocupado || !valor.trim()}>
            {ocupado ? <LoadingDots /> : <SearchIcon aria-hidden />} Buscar
          </Button>
        </div>
      </form>
    </div>
  );
}
