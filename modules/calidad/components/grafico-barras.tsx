import { escalaEje, type Barra } from "../lib/indicadores";

export interface Serie {
  id: string;
  nombre: string;
  color: string;
}

// En 360 px caben unas 6 etiquetas «11 nov.»; con año («9 dic. 2025») son más largas y caben 4.
const MAX_ETIQUETAS = 6;
const MAX_ETIQUETAS_CON_ANIO = 4;
const MAX_BARRAS_CON_TOTAL = 31;

// Barras verticales apiladas, hechas a mano (sin librerías). Un solo eje; tooltip con el desglose al pasar el mouse o con foco de teclado.
export function GraficoBarras({ barras, series, ariaLabel, unidad }: { barras: Barra[]; series: Serie[]; ariaLabel: string; unidad: string }) {
  const n = barras.length;
  const total = barras.reduce((s, b) => s + b.total, 0);
  const eje = escalaEje(Math.max(0, ...barras.map((b) => b.total)));
  const cadaCuanto = Math.ceil(n / ((barras[0]?.etiqueta.length ?? 0) > 8 ? MAX_ETIQUETAS_CON_ANIO : MAX_ETIQUETAS));
  const conTotal = n <= MAX_BARRAS_CON_TOTAL;
  const pct = (v: number) => `${(v / eje.max) * 100}%`;
  const activas = barras.filter((b) => b.total > 0);
  // «50 módulos = 20 Urban + 20 Ciro + 10 London»
  const ecuacion = (total: number, partes: { nombre: string; v: number }[]) => `${total} ${unidad} = ${partes.filter((p) => p.v > 0).map((p) => `${p.v} ${p.nombre}`).join(" + ")}`;
  const totalesSerie = series.map((s) => ({ nombre: s.nombre, v: barras.reduce((a, b) => a + (b.valores[s.id] ?? 0), 0) }));

  return (
    <div className="flex flex-col gap-3">
      {series.length > 1 && (
        <>
          <ul aria-label="Referencias" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {series.map((s, i) => (
              <li key={s.id} className="inline-flex items-center gap-2">
                <span aria-hidden className="size-3 rounded-sm" style={{ background: s.color }} />
                <span>{s.nombre}</span>
                <span className="tabular-nums text-muted-foreground">{totalesSerie[i].v}</span>
              </li>
            ))}
          </ul>
          {total > 0 && <p className="text-sm font-medium tabular-nums">En el período: {ecuacion(total, totalesSerie)}</p>}
        </>
      )}

      {total === 0 ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">No hay {unidad} en este período con esos filtros.</p>
      ) : (
        <div role="img" aria-label={ariaLabel}>
          <div className="flex">
            <div aria-hidden className="relative h-52 w-9 shrink-0">
              {eje.marcas.map((m) => (
                <span key={m} className="absolute right-2 translate-y-1/2 text-[11px] tabular-nums text-muted-foreground" style={{ bottom: pct(m) }}>
                  {m}
                </span>
              ))}
            </div>
            <div className="flex-1">
              <div className="relative h-52">
                {eje.marcas.map((m) => (
                  <div key={m} aria-hidden className="absolute inset-x-0 border-t border-border/60" style={{ bottom: pct(m) }} />
                ))}
                <div className="relative flex h-full gap-0.5">
                  {barras.map((b, i) => {
                    const primero = series.findIndex((s) => (b.valores[s.id] ?? 0) > 0);
                    const lado = i < n / 3 ? "left-0" : i > (2 * n) / 3 ? "right-0" : "left-1/2 -translate-x-1/2";
                    const desglose = series.filter((s) => (b.valores[s.id] ?? 0) > 0);
                    return (
                      <div
                        key={b.clave}
                        tabIndex={0}
                        aria-label={`${b.titulo}: ${b.total} ${unidad}${series.length > 1 && desglose.length > 0 ? ` (${desglose.map((s) => `${s.nombre} ${b.valores[s.id]}`).join(", ")})` : ""}`}
                        className="group relative h-full min-w-0 flex-1 rounded-t-sm outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {b.total > 0 && (
                          <>
                            {conTotal && (
                              <span className="absolute inset-x-0 mb-0.5 text-center text-[11px] font-medium tabular-nums" style={{ bottom: pct(b.total) }}>
                                {b.total}
                              </span>
                            )}
                            <div className="absolute bottom-0 left-1/2 flex w-[70%] max-w-7 -translate-x-1/2 flex-col-reverse overflow-hidden rounded-t-[4px]" style={{ height: pct(b.total), minHeight: 4 }}>
                              {series.map((s, k) => {
                                const v = b.valores[s.id] ?? 0;
                                if (v === 0) return null;
                                return <div key={s.id} className={k === primero ? "" : "border-t-2 border-background"} style={{ height: `${(v / b.total) * 100}%`, minHeight: k === primero ? 2 : 4, background: s.color }} />;
                              })}
                            </div>
                          </>
                        )}
                        <div role="presentation" className={`pointer-events-none absolute top-0 z-10 hidden w-max min-w-44 rounded-lg border bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block group-focus-visible:block ${lado}`}>
                          <p className="font-semibold">{b.titulo}</p>
                          {b.total === 0 ? (
                            <p className="text-muted-foreground">Sin producción</p>
                          ) : (
                            <>
                              {series.length > 1 &&
                                desglose.map((s) => (
                                  <p key={s.id} className="flex items-center gap-2">
                                    <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }} />
                                    <span className="flex-1">{s.nombre}</span>
                                    <span className="tabular-nums">{b.valores[s.id]}</span>
                                  </p>
                                ))}
                              <p className="mt-0.5 font-medium">
                                Total: <span className="tabular-nums">{b.total}</span> {unidad}
                              </p>
                              {series.length > 1 && <p className="tabular-nums text-muted-foreground">{ecuacion(b.total, desglose.map((s) => ({ nombre: s.nombre, v: b.valores[s.id] })))}</p>}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div aria-hidden className="flex h-5 gap-0.5 pt-1">
                {barras.map((b, i) => (
                  <div key={b.clave} className="relative min-w-0 flex-1">
                    {i % cadaCuanto === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-muted-foreground">{b.etiqueta}</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {total > 0 && <p className="text-xs text-muted-foreground">Se muestran solo los períodos con producción.</p>}

      {total > 0 && (
        <details className="text-sm">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Ver como tabla</summary>
          <div className="max-h-72 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background text-left">
                <tr className="border-b">
                  <th className="px-3 py-2 font-medium">Período</th>
                  {series.length > 1 && series.map((s) => <th key={s.id} className="px-3 py-2 text-right font-medium">{s.nombre}</th>)}
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {activas.map((b) => (
                  <tr key={b.clave} className="border-b last:border-0">
                    <td className="whitespace-nowrap px-3 py-1.5">{b.titulo}</td>
                    {series.length > 1 && series.map((s) => <td key={s.id} className="px-3 py-1.5 text-right tabular-nums">{b.valores[s.id] ?? 0}</td>)}
                    <td className="px-3 py-1.5 text-right font-medium tabular-nums">{b.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
