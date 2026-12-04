// ============================================================
// LIMPIEZA — qué se puede marcar como hecho
// Sin base de datos: lo usa el panel en el navegador.
// La clave es lo que se guarda en `limpiezas.tareas`; no cambiarla una vez en
// uso (la bitácora vieja dejaría de reconocerla). Para agregar, sumar al final.
// ============================================================
export const TAREAS_LIMPIEZA = {
  aseo: "Aseo general",
  blancos: "Cambio de blancos (sábanas y toallas)",
  bano: "Lavado de baño",
  pisos: "Barrer y trapear",
  basura: "Sacar la basura",
  amenidades: "Reponer jabón, papel y amenidades",
  desinfeccion: "Desinfección de superficies",
  revision: "Revisión de aire, TV y focos",
} as const;

export type TareaLimpieza = keyof typeof TAREAS_LIMPIEZA;
export const CLAVES_TAREAS = Object.keys(TAREAS_LIMPIEZA) as TareaLimpieza[];

/** Lo que casi siempre se hace tras una salida: sale ya marcado. */
export const TAREAS_DE_SALIDA: TareaLimpieza[] = ["aseo", "blancos", "bano", "pisos", "basura", "amenidades"];

export function nombreTarea(clave: string): string {
  return (TAREAS_LIMPIEZA as Record<string, string>)[clave] ?? clave;
}

/** Una limpieza tal como la muestra el panel. */
export interface LimpiezaPanel {
  id: string;
  roomId: string;
  cuarto: string; // "KS-01"
  habitacion: string; // nombre de la habitación
  motivo: string; // salida | programada
  fecha: string; // YYYY-MM-DD
  tareas: string[];
  personal: string;
  notas: string;
  hechaEn: string | null; // ISO
}
