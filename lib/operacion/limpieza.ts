// ============================================================
// LIMPIEZA — pendientes, programadas y bitácora (/admin/limpieza)
// ============================================================
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureDb } from "@/lib/db/ensure";
import { limpiezas, rooms, roomTypes } from "@/lib/db/schema";
import { isValidISODate, todayISO } from "@/lib/booking/engine";
import { CLAVES_TAREAS, type LimpiezaPanel } from "./limpieza-def";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEXTO_MAX = 300;

function limpiar(texto: unknown, max: number): string {
  return typeof texto === "string" ? texto.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

async function listar(
  estado: "pendiente" | "hecha",
  limite: number,
  roomId?: string,
): Promise<LimpiezaPanel[]> {
  await ensureDb();
  const filas = await db
    .select({ l: limpiezas, cuarto: rooms.numero, habitacion: roomTypes.nombre })
    .from(limpiezas)
    .leftJoin(rooms, eq(limpiezas.roomId, rooms.id))
    .leftJoin(roomTypes, eq(rooms.roomTypeId, roomTypes.id))
    .where(
      roomId && UUID.test(roomId)
        ? and(eq(limpiezas.estado, estado), eq(limpiezas.roomId, roomId))
        : eq(limpiezas.estado, estado),
    )
    .orderBy(
      ...(estado === "pendiente"
        ? [asc(limpiezas.fecha), asc(rooms.numero)]
        : [desc(limpiezas.hechaEn)]),
    )
    .limit(limite);
  return filas.map(({ l, cuarto, habitacion }) => ({
    id: l.id,
    roomId: l.roomId,
    cuarto: cuarto ?? "—",
    habitacion: habitacion ?? "—",
    motivo: l.motivo,
    fecha: l.fecha,
    tareas: l.tareas,
    personal: l.personal,
    notas: l.notas,
    hechaEn: l.hechaEn ? l.hechaEn.toISOString() : null,
  }));
}

/** Lo que falta por limpiar, lo más urgente primero. */
export const limpiezasPendientes = () => listar("pendiente", 200);
/** Bitácora: las últimas limpiezas hechas (de todas o de una sola habitación). */
export const bitacoraLimpiezas = (limite = 100, roomId?: string) => listar("hecha", limite, roomId);

/**
 * Deja una limpieza pendiente por la salida de un huésped. Si el cuarto ya
 * tiene una pendiente (p. ej. programada para hoy) no se duplica: una sola
 * limpieza deja listo el cuarto.
 */
export async function pedirLimpiezaPorSalida(roomId: string, bookingId: string): Promise<void> {
  const [ya] = await db
    .select({ id: limpiezas.id })
    .from(limpiezas)
    .where(and(eq(limpiezas.roomId, roomId), eq(limpiezas.estado, "pendiente")))
    .limit(1);
  if (ya) return;
  await db.insert(limpiezas).values({ roomId, bookingId, motivo: "salida", fecha: todayISO() });
}

/** Agenda una limpieza para un cuarto (aunque no esté ocupado). */
export async function programarLimpieza(input: {
  roomId: unknown;
  fecha: unknown;
  notas: unknown;
}): Promise<Resultado> {
  await ensureDb();
  const roomId = String(input.roomId ?? "");
  const fecha = String(input.fecha ?? "");
  if (!UUID.test(roomId)) return { ok: false, error: "Elige una habitación." };
  if (!isValidISODate(fecha)) return { ok: false, error: "Elige la fecha de la limpieza." };
  if (fecha < todayISO()) return { ok: false, error: "La fecha no puede ser un día que ya pasó." };
  const [cuarto] = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(and(eq(rooms.id, roomId), eq(rooms.activa, true)))
    .limit(1);
  if (!cuarto) return { ok: false, error: "Esa habitación ya no existe." };
  const [repetida] = await db
    .select({ id: limpiezas.id })
    .from(limpiezas)
    .where(
      and(eq(limpiezas.roomId, roomId), eq(limpiezas.estado, "pendiente"), eq(limpiezas.fecha, fecha)),
    )
    .limit(1);
  if (repetida)
    return { ok: false, error: "Esa habitación ya tiene una limpieza pendiente para ese día." };
  await db
    .insert(limpiezas)
    .values({ roomId, motivo: "programada", fecha, notas: limpiar(input.notas, TEXTO_MAX) });
  return { ok: true };
}

/** Registra una limpieza pendiente como hecha: qué se hizo, quién y notas. */
export async function registrarLimpieza(
  id: string,
  input: { tareas: unknown; personal: unknown; notas: unknown },
): Promise<Resultado> {
  await ensureDb();
  if (!UUID.test(id)) return { ok: false, error: "Esa limpieza ya no existe." };
  if (!Array.isArray(input.tareas))
    return { ok: false, error: "Marca al menos una cosa de lo que se hizo." };
  const tareas = CLAVES_TAREAS.filter((t) => (input.tareas as unknown[]).includes(t));
  if (tareas.length === 0)
    return { ok: false, error: "Marca al menos una cosa de lo que se hizo." };
  const personal = limpiar(input.personal, 60);
  if (!personal) return { ok: false, error: "Escribe quién hizo la limpieza." };

  const hechas = await db
    .update(limpiezas)
    .set({
      estado: "hecha",
      tareas,
      personal,
      notas: limpiar(input.notas, TEXTO_MAX),
      hechaEn: new Date(),
    })
    .where(and(eq(limpiezas.id, id), eq(limpiezas.estado, "pendiente")))
    .returning({ id: limpiezas.id });
  if (hechas.length === 0)
    return { ok: false, error: "Esa limpieza ya estaba registrada o se canceló." };
  return { ok: true };
}

/** Quita una limpieza PENDIENTE (la bitácora de las hechas no se borra). */
export async function cancelarLimpieza(id: string): Promise<Resultado> {
  await ensureDb();
  if (!UUID.test(id)) return { ok: false, error: "Esa limpieza ya no existe." };
  const borradas = await db
    .delete(limpiezas)
    .where(and(eq(limpiezas.id, id), eq(limpiezas.estado, "pendiente")))
    .returning({ id: limpiezas.id });
  if (borradas.length === 0)
    return { ok: false, error: "Esa limpieza ya estaba registrada o se canceló." };
  return { ok: true };
}
