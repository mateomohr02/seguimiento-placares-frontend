// Llamadas del navegador a /calidad-api (proxy al backend). Devuelve siempre un resultado, nunca lanza.
export type Resultado<T> = { ok: true; data: T } | { ok: false; status: number; message: string; data?: unknown };

/** `keepalive`: el navegador termina de enviar el pedido aunque se cierre la pestaña (guardado al salir; cuerpo de hasta 64 KB). */
export async function llamar<T>(ruta: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown, opciones?: { keepalive?: boolean }): Promise<Resultado<T>> {
  try {
    const res = await fetch(`/calidad-api/${ruta}`, {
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

export const enc = encodeURIComponent;
