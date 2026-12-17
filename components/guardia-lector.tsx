"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

// El lector USB se comporta como un teclado: fuera de Escanear, sus TAB y su Enter final mueven el foco y
// "tocan" botones o enlaces al azar. Se lo reconoce por la velocidad: tipea cada pocos milisegundos y una
// persona casi nunca encadena 3 teclas a menos de 40 ms. Esas ráfagas se descartan y se avisa.
const PAUSA_MS = 40;
const MIN_RAFAGA = 3;
// Donde el lector sí se usa (Escanear de Calidad) o hace falta el teclado tal cual (ingreso con PIN, escaneo de piezas).
const RUTAS_LIBRES = /^\/(login|escaneo)(\/|$)|^\/(calidad|armado)\/[^/]+\/escanear\/?$/;

export function GuardiaLector() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (RUTAS_LIBRES.test(pathname)) return;
    let ultimo = -Infinity;
    let rafaga = 0;
    let avisado = false;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      rafaga = e.timeStamp - ultimo < PAUSA_MS ? rafaga + 1 : 1;
      ultimo = e.timeStamp;
      if (rafaga < MIN_RAFAGA) return;
      e.preventDefault();
      e.stopPropagation();
      if (avisado) return;
      avisado = true;
      setTimeout(() => (avisado = false), 3000);
      toast("Lectura del lector ignorada", {
        description: "Para controlar módulos, escaneá desde la pantalla Escanear.",
        action: { label: "Ir a Escanear", onClick: () => router.push("/calidad") },
      });
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, [pathname, router]);

  return null;
}
