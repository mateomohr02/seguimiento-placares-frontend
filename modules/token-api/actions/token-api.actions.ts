"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/api-client";
import type { TokenConSecreto } from "../types/token-api.types";

export type TokenActionResult = { success: true } | { success: false; message: string };
export type TokenSecretoResult = { success: true; secreto: string; nombre: string } | { success: false; message: string };

// Los mensajes del backend (400/403/409) llegan tal cual a la pantalla.
async function ejecutar<T>(fn: () => Promise<T>, falla: string): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  try {
    const data = await fn();
    revalidatePath("/usuarios");
    return { ok: true, data };
  } catch (err) {
    unstable_rethrow(err); // deja pasar el redirect al login (sesión vencida)
    return { ok: false, message: err instanceof ApiError ? err.message : falla };
  }
}

async function conSecreto(fn: () => Promise<TokenConSecreto>, falla: string): Promise<TokenSecretoResult> {
  const r = await ejecutar(fn, falla);
  return r.ok ? { success: true, secreto: r.data.secreto, nombre: r.data.token.nombre } : { success: false, message: r.message };
}

async function simple(fn: () => Promise<unknown>, falla: string): Promise<TokenActionResult> {
  const r = await ejecutar(fn, falla);
  return r.ok ? { success: true } : { success: false, message: r.message };
}

export async function crearTokenAction(input: { usuario_id: string; nombre: string; dias: number }): Promise<TokenSecretoResult> {
  return conSecreto(() => apiFetch<TokenConSecreto>("/tokens-api", { method: "POST", body: input }), "Error inesperado al crear el token.");
}

export async function regenerarTokenAction(id: string): Promise<TokenSecretoResult> {
  return conSecreto(
    () => apiFetch<TokenConSecreto>(`/tokens-api/${encodeURIComponent(id)}/regenerar`, { method: "POST", body: {} }),
    "Error inesperado al regenerar el token.",
  );
}

export async function extenderTokenAction(id: string, venceEn: string): Promise<TokenActionResult> {
  return simple(
    () => apiFetch(`/tokens-api/${encodeURIComponent(id)}`, { method: "PATCH", body: { vence_en: venceEn } }),
    "Error inesperado al cambiar el vencimiento.",
  );
}

export async function revocarTokenAction(id: string): Promise<TokenActionResult> {
  return simple(() => apiFetch(`/tokens-api/${encodeURIComponent(id)}/revocar`, { method: "POST", body: {} }), "Error inesperado al revocar el token.");
}

export async function eliminarTokenAction(id: string): Promise<TokenActionResult> {
  return simple(() => apiFetch(`/tokens-api/${encodeURIComponent(id)}`, { method: "DELETE" }), "Error inesperado al eliminar el token.");
}
