import { proxyJson } from "@/lib/api/proxy-json";

// Pedidos cargados en la app (con o sin piezas a termolaminar): para elegir el pedido de un registro «Reproceso».
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return proxyJson(`/planillas/pedidos-vigentes?q=${encodeURIComponent(q)}`, { method: "GET" });
}
