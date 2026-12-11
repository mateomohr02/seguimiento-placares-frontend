import { redirect } from "next/navigation";

// Los indicadores pasaron a /indicadores (diseño.md §23.15); se conserva la dirección vieja.
export default async function IndicadoresCalidadViejo({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const f = await searchParams;
  const q = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  redirect(q ? `/indicadores?${q}` : "/indicadores");
}
