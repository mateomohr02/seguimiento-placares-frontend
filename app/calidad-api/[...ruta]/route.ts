// Proxy de Calidad: el navegador solo habla con el frontend. Reenvía /calidad-api/<ruta> a /api/calidad/<ruta>
// (el backend valida sesión y permisos de cada endpoint).
import { proxyJson } from "@/lib/api/proxy-json";

type Ctx = { params: Promise<{ ruta: string[] }> };

const destino = async (req: Request, ctx: Ctx) => {
  const { ruta } = await ctx.params;
  return `/calidad/${ruta.map(encodeURIComponent).join("/")}${new URL(req.url).search}`;
};

const conCuerpo = (method: string) => async (req: Request, ctx: Ctx) => proxyJson(await destino(req, ctx), { method, body: await req.text() });

export async function GET(req: Request, ctx: Ctx) {
  return proxyJson(await destino(req, ctx), { method: "GET" });
}
export const POST = conCuerpo("POST");
export const PUT = conCuerpo("PUT");
export const PATCH = conCuerpo("PATCH");
export async function DELETE(req: Request, ctx: Ctx) {
  return proxyJson(await destino(req, ctx), { method: "DELETE" });
}
