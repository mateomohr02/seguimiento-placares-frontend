// Llamadas del navegador a /armado-api (proxy al backend). Devuelve siempre un resultado, nunca lanza.
import type { Resultado } from "@/modules/calidad/lib/cliente";

export { enc, type Resultado } from "@/modules/calidad/lib/cliente";

export async function llamar<T>(ruta: string, method: "GET" | "POST" | "PUT" = "GET", body?: unknown, opciones?: { keepalive?: boolean }): Promise<Resultado<T>> {
  try {
    const res = await fetch(`/armado-api/${ruta}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      keepalive: opciones?.keepalive,
    });
    const json = (await res.json().catch(() => null)) as { data?: T; message?: string } | null;
    if (res.status === 401) return { ok: false, status: 401, message: "La sesión venció. Recargá la página para volver a ingresar." };
    if (!res.ok) return { ok: false, status: res.status, message: json?.message ?? "No se pudo completar la acción.", data: json?.data };
    return { ok: true, data: json?.data as T };
  } catch {
    return { ok: false, status: 0, message: "No hay conexión con el servidor. Revisá la red e intentá de nuevo." };
  }
}
