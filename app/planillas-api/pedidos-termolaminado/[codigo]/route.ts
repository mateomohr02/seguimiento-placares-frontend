import { proxyJson } from "@/lib/api/proxy-json";

type Ctx = RouteContext<"/planillas-api/pedidos-termolaminado/[codigo]">;

// Un pedido con su total y lo que queda por cargar (404 si no existe o no tiene piezas a termolaminar).
export async function GET(req: Request, ctx: Ctx) {
  const { codigo } = await ctx.params;
  const src = new URL(req.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of ["estacion", "planilla_id"]) {
    const v = src.get(k);
    if (v) qs.set(k, v);
  }
  return proxyJson(`/planillas/pedidos-termolaminado/${encodeURIComponent(codigo)}?${qs}`, { method: "GET" });
}
