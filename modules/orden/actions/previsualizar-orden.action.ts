"use server";

import { unstable_rethrow } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import { CreateOrdenSchema } from "../schemas/create-orden.schema";
import type { OrdenPrevisualizada } from "../types/orden.types";

export type PrevisualizarOrdenActionResult =
  | { success: true; preview: OrdenPrevisualizada }
  | { success: false; message: string };

// Paso 1 de la carga: no escribe nada, solo compara el despiece de TeoWin con la partida.
export async function previsualizarOrdenAction(input: unknown): Promise<PrevisualizarOrdenActionResult> {
  const parsed = CreateOrdenSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    const preview = await apiFetch<OrdenPrevisualizada>("/ordenes/previsualizar", {
      method: "POST",
      body: parsed.data,
    });
    return { success: true, preview };
  } catch (err) {
    unstable_rethrow(err); // deja pasar el redirect al login (sesión vencida)
    const message = err instanceof ApiError ? err.message : "Error inesperado al revisar la orden.";
    return { success: false, message };
  }
}
