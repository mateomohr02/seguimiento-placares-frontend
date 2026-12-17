"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { LoadingDots } from "@/components/loading-dots";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createOrdenAction } from "../actions/create-orden.action";
import { previsualizarOrdenAction } from "../actions/previsualizar-orden.action";
import { armarResolucionesCajones, type EleccionCajones, type EleccionesCajones } from "../lib/cajones";
import { armarResoluciones, claveItem, todosLosItems, type Eleccion, type Elecciones } from "../lib/resoluciones";
import { CreateOrdenSchema } from "../schemas/create-orden.schema";
import type { OrdenPrevisualizada } from "../types/orden.types";
import { AvisoCajones } from "./aviso-cajones";
import { AvisoModulosOcultos } from "./aviso-modulos-ocultos";
import { ResolverDiferencias } from "./resolver-diferencias";

type FormInput = z.input<typeof CreateOrdenSchema>;
type FormOutput = z.output<typeof CreateOrdenSchema>;

// Carga en dos pasos: 1) número de orden → se previsualiza (no escribe nada); 2) si el despiece no coincide con la
// partida se resuelve módulo por módulo, y recién al confirmar se carga la orden. Cancelar no deja nada cargado.
export function AgregarOrdenDialog() {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<OrdenPrevisualizada | null>(null);
  const [elecciones, setElecciones] = useState<Elecciones>({});
  const [pendientes, setPendientes] = useState<Set<string>>(new Set());
  const [cajones, setCajones] = useState<EleccionesCajones>({});
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(CreateOrdenSchema),
  });

  function cerrar() {
    setOpen(false);
    setPreview(null);
    setElecciones({});
    setCajones({});
    setPendientes(new Set());
    reset();
  }

  async function onSubmit(values: FormOutput) {
    const result = await previsualizarOrdenAction(values);
    if (!result.success) {
      toast.error("No se pudo revisar la orden", { description: result.message });
      return;
    }
    setElecciones({});
    setCajones({});
    setPendientes(new Set());
    setPreview(result.preview);
  }

  function elegir(clave: string, eleccion: Eleccion) {
    setElecciones((prev) => ({ ...prev, [clave]: eleccion }));
    setPendientes((prev) => {
      if (!prev.has(clave)) return prev;
      const next = new Set(prev);
      next.delete(clave);
      return next;
    });
  }

  const elegirCajones = (clave: string, eleccion: EleccionCajones) => setCajones((prev) => ({ ...prev, [clave]: eleccion }));

  const items = preview ? todosLosItems(preview) : [];
  const hayQueResolver = items.length > 0;
  const resoluciones = preview ? armarResoluciones(preview, elecciones) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setOpen(true);
        else cerrar();
      }}
    >
      <DialogTrigger render={<Button>Agregar orden</Button>} />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {!preview ? (
          <form onSubmit={handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>Agregar orden</DialogTitle>
              <DialogDescription>
                Sincroniza los pedidos, módulos y piezas (placares y cocinas) de una orden de fabricación desde TeoWin
                (solo lectura). Antes de cargarla se revisa que el termolaminado del despiece coincida con la partida.
              </DialogDescription>
            </DialogHeader>

            <Field className="mt-4">
              <FieldLabel htmlFor="codigoOrdenFabricacion">Número de orden de fabricación</FieldLabel>
              <Input
                id="codigoOrdenFabricacion"
                type="number"
                inputMode="numeric"
                placeholder="263500002"
                autoFocus
                {...register("codigoOrdenFabricacion")}
              />
              <FieldError errors={[errors.codigoOrdenFabricacion]} />
            </Field>

            <DialogFooter>
              <Button type="submit" disabled={isSubmitting} className="min-h-11">
                {isSubmitting ? <LoadingDots /> : "Revisar orden"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                Orden {preview.numeroOrdenCustom} — {preview.descripcion}
              </DialogTitle>
              <DialogDescription>
                {hayQueResolver
                  ? "Resolvé las diferencias de termolaminado para poder cargar la orden."
                  : "El despiece coincide con la partida. Se cargan los pedidos, módulos y piezas de la orden."}
              </DialogDescription>
            </DialogHeader>

            <AvisoModulosOcultos modulos={preview.modulos_ocultos_3d ?? []} />
            <AvisoCajones preview={preview} elecciones={cajones} onElegir={elegirCajones} />

            {hayQueResolver ? (
              <ResolverDiferencias preview={preview} elecciones={elecciones} pendientes={pendientes} onElegir={elegir} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {preview.pedidos.length} {preview.pedidos.length === 1 ? "pedido" : "pedidos"} sin diferencias.
              </p>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  setPreview(null);
                  setPendientes(new Set());
                }}
              >
                Volver
              </Button>
              <ConfirmActionButton
                label="Cargar orden"
                variant="default"
                className="min-h-11"
                disabled={!resoluciones}
                title="¿Cargar la orden?"
                description={
                  hayQueResolver ? (
                    <>
                      Se carga la orden {preview.numeroOrdenCustom} con las cantidades de termolaminado elegidas. El total
                      queda fijo: para cambiarlo hay que eliminar la orden y volver a cargarla.
                    </>
                  ) : (
                    <>Se carga la orden {preview.numeroOrdenCustom} desde TeoWin.</>
                  )
                }
                confirmLabel="Cargar"
                successMessage={`Orden ${preview.numeroOrdenCustom} sincronizada desde TeoWin.`}
                errorTitle="No se pudo agregar la orden"
                run={async () => {
                  const r = await createOrdenAction({
                    codigoOrdenFabricacion: preview.codigoOrdenFabricacion,
                    resoluciones: resoluciones ?? [],
                    resoluciones_cajones: armarResolucionesCajones(preview, cajones),
                  });
                  if (!r.success) {
                    if (r.pendientes?.length) {
                      setPendientes(new Set(r.pendientes.map((p) => claveItem(p.pedido, p.modulo_id))));
                    }
                    return { success: false, message: r.message };
                  }
                  cerrar();
                  return { success: true };
                }}
              />
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
