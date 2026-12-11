"use client";

import { useCallback, useEffect, useState } from "react";
import { llamar } from "../lib/cliente";
import type { ControlDTO } from "../types/calidad.types";

// Historial de Escanear de Calidad (diseño.md §23.20): lo que marcó este usuario en las últimas 24 h, leído del servidor
// (antes vivía en el navegador y se perdía al cambiar de equipo o de dirección). Se recarga después de cada escaneo o cancelación.
export function useHistorialCalidad() {
  const [items, setItems] = useState<ControlDTO[]>([]);

  const recargar = useCallback(async () => {
    const r = await llamar<ControlDTO[]>("mis-controles");
    if (r.ok) setItems(r.data); // si falla, queda lo último cargado
  }, []);

  useEffect(() => {
    let vigente = true;
    void llamar<ControlDTO[]>("mis-controles").then((r) => {
      if (vigente && r.ok) setItems(r.data);
    });
    return () => {
      vigente = false;
    };
  }, []);

  return { items, recargar };
}
