"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { CargarOrdenSchema } from "../schemas/create-orden.schema";
import type { Orden, PendienteResolucion } from "../types/orden.types";

export type CreateOrdenActionResult =
  | { success: true; orden: Orden }
  | { success: false; message: string; pendientes?: PendienteResolucion[] };

// Paso 2 de la carga: trae la orden desde TeoWin con el termolaminado ya resuelto (resoluciones vacías si no hubo diferencias).
export async function createOrdenAction(input: unknown): Promise<CreateOrdenActionResult> {
  const parsed = CargarOrdenSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    const orden = await apiFetch<Orden>("/ordenes", {
      method: "POST",
      body: parsed.data,
    });
    // Los estados se propagan entre niveles (pieza/módulo/pedido/orden): se invalida todo
    // para que ninguna vista (incluida la de arriba, al volver) muestre estados viejos.
    revalidatePath("/", "layout");
    return { success: true, orden };
  } catch (err) {
    unstable_rethrow(err); // deja pasar el redirect al login (sesión vencida)
    if (err instanceof ApiError) {
      const data = err.data as { pendientes?: PendienteResolucion[] } | null | undefined;
      const pendientes = err.status === 422 && Array.isArray(data?.pendientes) ? data.pendientes : undefined;
      return { success: false, message: err.message, pendientes };
    }
    return { success: false, message: "Error inesperado al agregar la orden." };
  }
}
