"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface SecretoVisible {
  nombre: string;
  secreto: string;
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Sin HTTPS el portapapeles moderno no está disponible: se cae al método viejo.
    try {
      const ta = document.createElement("textarea");
      ta.value = texto;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function BloqueCopiable({ titulo, texto, ayuda }: { titulo: string; texto: string; ayuda?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    if (await copiarTexto(texto)) {
      setCopiado(true);
      toast.success("Copiado.");
      setTimeout(() => setCopiado(false), 2500);
    } else {
      toast.error("No se pudo copiar solo", { description: "Seleccioná el texto y copialo a mano." });
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{titulo}</span>
      {ayuda && <span className="text-xs text-muted-foreground">{ayuda}</span>}
      <textarea
        readOnly
        value={texto}
        rows={Math.min(5, Math.ceil(texto.length / 60))}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full resize-none break-all rounded-lg border border-input bg-muted/40 p-2.5 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <Button type="button" variant="outline" className="h-11 self-start px-4" onClick={copiar}>
        {copiado ? <CheckIcon /> : <CopyIcon />} {copiado ? "Copiado" : "Copiar"}
      </Button>
    </div>
  );
}

// Muestra el token completo UNA sola vez (al crear o regenerar). Al cerrar, el padre descarta el secreto del estado.
export function TokenSecretoDialog({ secreto, onCerrar }: { secreto: SecretoVisible | null; onCerrar: () => void }) {
  const comando = secreto
    ? `claude mcp add --transport http --scope user seguimiento ${window.location.origin}/api/mcp --header "Authorization: Bearer ${secreto.secreto}"`
    : "";

  return (
    <Dialog open={secreto !== null} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent showCloseButton={false} className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Token «{secreto?.nombre}» listo</DialogTitle>
          <DialogDescription>
            <strong className="text-destructive">No se vuelve a mostrar: copialo ahora.</strong> Si lo perdés, hay que regenerarlo.
          </DialogDescription>
        </DialogHeader>
        {secreto && (
          <div className="flex flex-col gap-4">
            <BloqueCopiable titulo="Token" texto={secreto.secreto} />
            <BloqueCopiable
              titulo="Comando para conectar Claude Code"
              ayuda="Pegalo en una terminal de la PC donde se va a usar. Ya trae el token adentro."
              texto={comando}
            />
          </div>
        )}
        <DialogFooter>
          <Button type="button" className="h-11 px-5" onClick={onCerrar}>
            Ya lo copié, cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
