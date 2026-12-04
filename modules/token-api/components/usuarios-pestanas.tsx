"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

// Pestañas de la pantalla de usuarios: «Personas» y, solo con tokens.gestionar, «Tokens del MCP».
export function UsuariosPestanas({ personas, tokens }: { personas: ReactNode; tokens: ReactNode }) {
  const [vista, setVista] = useState<"personas" | "tokens">("personas");
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex gap-2">
        <Button role="tab" aria-selected={vista === "personas"} variant={vista === "personas" ? "default" : "outline"} className="h-11 px-4" onClick={() => setVista("personas")}>
          Personas
        </Button>
        <Button role="tab" aria-selected={vista === "tokens"} variant={vista === "tokens" ? "default" : "outline"} className="h-11 px-4" onClick={() => setVista("tokens")}>
          Tokens del MCP
        </Button>
      </div>
      <div hidden={vista !== "personas"}>{personas}</div>
      <div hidden={vista !== "tokens"}>{tokens}</div>
    </div>
  );
}
