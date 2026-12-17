import { z } from "zod";

export const CreateOrdenSchema = z.object({
  codigoOrdenFabricacion: z.coerce
    .number({ error: "Ingresá el número de orden de fabricación." })
    .int("El número de orden debe ser un entero.")
    .positive("El número de orden debe ser positivo."),
});

export type CreateOrdenSchemaType = z.infer<typeof CreateOrdenSchema>;

// Cómo se resolvió cada módulo con diferencia entre despiece y partida (termolaminado).
export const ResolucionTermoSchema = z.object({
  pedido: z.string().min(1),
  modulo_id: z.number().int(),
  origen: z.enum(["DESPIECE", "PARTIDA", "MANUAL"]),
  cantidad: z.number().int("La cantidad debe ser un entero.").min(0, "La cantidad no puede ser negativa."),
});

// Cajones elegidos al cargar (diseño.md §24.4); `cantidad` solo con MANUAL.
export const ResolucionCajonesSchema = z.object({
  pedido: z.string().min(1),
  modulo_id: z.number().int(),
  origen: z.enum(["DESPIECE", "PARTIDA", "MANUAL"]),
  cantidad: z.number().int("La cantidad debe ser un entero.").min(0, "La cantidad no puede ser negativa.").optional(),
});

export const CargarOrdenSchema = z.object({
  codigoOrdenFabricacion: CreateOrdenSchema.shape.codigoOrdenFabricacion,
  resoluciones: z.array(ResolucionTermoSchema),
  resoluciones_cajones: z.array(ResolucionCajonesSchema).optional(),
});
