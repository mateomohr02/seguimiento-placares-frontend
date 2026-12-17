// Proxy de Armado: el navegador solo habla con el frontend. Reenvía /armado-api/<ruta> a /api/armado/<ruta>
// (el backend valida sesión y permisos de cada endpoint).
import { proxyJson } from "@/lib/api/proxy-json";

type Ctx = { params: Promise<{ ruta: string[] }> };

const destino = async (req: Request, ctx: Ctx) => {
  const { ruta } = await ctx.params;
  return `/armado/${ruta.map(encodeURIComponent).join("/")}${new URL(req.url).search}`;
};

const conCuerpo = (method: string) => async (req: Request, ctx: Ctx) => proxyJson(await destino(req, ctx), { method, body: await req.text() });

export async function GET(req: Request, ctx: Ctx) {
  return proxyJson(await destino(req, ctx), { method: "GET" });
}
export const POST = conCuerpo("POST");
export const PUT = conCuerpo("PUT");
