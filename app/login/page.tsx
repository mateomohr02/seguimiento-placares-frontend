import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSesion } from "@/lib/auth/sesion";
import { LoginForm } from "@/modules/auth/components/login-form";

export const metadata: Metadata = { title: "Ingresar — Seguimiento Productivo" };

export default async function LoginPage() {
  // Con sesión válida (validada contra el backend, no solo por el vencimiento del
  // token) el login no se muestra: va al inicio. Sin sesión, sesión inválida o
  // backend caído se ve el login normal. El redirect va fuera del catch porque
  // lanza una excepción interna que no hay que tragarse.
  const sesion = await getSesion().catch(() => null);
  if (sesion) redirect(sesion.rol === "gerencia" ? "/indicadores" : "/");

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10 apaisado:py-4">
      <LoginForm />
    </main>
  );
}
