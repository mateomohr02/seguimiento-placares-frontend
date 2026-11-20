import { apiFetch } from "@/lib/api/api-client";
import { VolverLink } from "@/components/volver-link";
import { requireSesion } from "@/lib/auth/sesion";
import { PERMISOS, puede } from "@/lib/auth/permisos";
import { ModulosTable } from "@/modules/modulo/components/modulos-table";
import type { Modulo } from "@/modules/modulo/types/modulo.types";
import type { PedidoConOrden } from "@/modules/pedido/types/pedido.types";
import { EstadoBadge } from "@/components/estado-badge";
import { LineasBadges } from "@/components/linea-badge";
import { ModulosSinCorte } from "@/modules/pedido/components/modulos-sin-corte";
import { PedidoNav } from "@/modules/pedido/components/pedido-nav";
import { TIPOS_OBLIGATORIOS } from "@/modules/documento-pedido/types/documento-pedido.types";
import { DocumentacionPedido } from "@/modules/documento-pedido/components/documentacion-pedido";
import { PlanosPedido } from "@/modules/plano-pedido/components/planos-pedido";
import { EscenasPedido } from "@/modules/escena-pedido/components/escenas-pedido";
import type { EscenaPedido } from "@/modules/escena-pedido/types/escena-pedido.types";
import type { PlanoPedido } from "@/modules/plano-pedido/types/plano-pedido.types";
import type { DocumentoPedido } from "@/modules/documento-pedido/types/documento-pedido.types";

export default async function PedidoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const puedeGestionar = puede(await requireSesion(), PERMISOS.DOCUMENTACION_GESTIONAR);
  const [pedido, modulos, documentos, planos, escenas] = await Promise.all([
    apiFetch<PedidoConOrden>(`/pedidos/${id}`),
    apiFetch<Modulo[]>(`/pedidos/${id}/modulos`),
    apiFetch<DocumentoPedido[]>(`/pedidos/${id}/documentos`),
    apiFetch<PlanoPedido[]>(`/pedidos/${id}/planos`),
    apiFetch<EscenaPedido[]>(`/pedidos/${id}/escenas`),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <div>
        <VolverLink href={`/ordenes/${pedido.orden.id}`}>Orden {pedido.orden.numeroOrdenCustom}</VolverLink>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">
            Pedido {pedido.codigo_pedido} — {pedido.referencia}
          </h1>
          <EstadoBadge estado={pedido.estado} />
          <LineasBadges lineas={pedido.lineas} />
          {pedido.termo_total != null && (
            <span className="text-sm text-muted-foreground">
              Termolaminado: <strong className="text-foreground">{pedido.termo_total}</strong>
            </span>
          )}
        </div>
      </div>

      <PedidoNav
        items={[
          { id: "modulacion", label: "Modulación", count: modulos.length },
          {
            id: "documentacion",
            label: "Documentación",
            count: documentos.length,
            alerta: TIPOS_OBLIGATORIOS.some((t) => !documentos.some((d) => d.tipo === t)),
          },
          { id: "planos", label: "Planos", count: planos.length },
          { id: "escenas", label: "Escenas 3D", count: escenas.length },
        ]}
      />

      <section id="modulacion" className="flex scroll-mt-20 flex-col gap-4">
        <h2 className="text-lg font-semibold">Modulación</h2>
        <ModulosTable modulos={modulos} />
      </section>

      <ModulosSinCorte modulos={pedido.modulos_sin_corte ?? []} />

      <DocumentacionPedido
        pedidoId={id}
        codigoPedido={pedido.codigo_pedido}
        documentos={documentos}
        lineas={pedido.lineas}
        puedeGestionar={puedeGestionar}
      />

      <PlanosPedido pedidoId={id} planos={planos} modulos={modulos} puedeGestionar={puedeGestionar} />

      <EscenasPedido pedidoId={id} escenas={escenas} puedeGestionar={puedeGestionar} />
    </main>
  );
}
