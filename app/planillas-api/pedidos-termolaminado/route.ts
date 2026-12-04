import { proxyJson } from "@/lib/api/proxy-json";

// Pedidos con piezas a termolaminar y lo que queda por cargar en una planilla (Lijado, Encolado o PVC): para elegir el
// pedido de un registro «Pedido». Parámetros: estacion, planilla_id (opcional), q (opcional), limite (opcional).
export async function GET(req: Request) {
  const src = new URL(req.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of ["estacion", "planilla_id", "q", "limite"]) {
    const v = src.get(k);
    if (v) qs.set(k, v);
  }
  return proxyJson(`/planillas/pedidos-termolaminado?${qs}`, { method: "GET" });
}
