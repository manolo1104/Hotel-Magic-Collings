// ============================================================
// RECEPCIÓN — check-in y check-out (/admin/recepcion)
//
// `checkin_en` / `checkout_en` guardan cuándo entró y salió DE VERDAD el
// huésped. No tocan fechas, total ni disponibilidad: el cuarto sigue ocupado
// según las fechas reservadas. Al hacer check-out el cuarto queda con una
// limpieza pendiente (lib/operacion/limpieza.ts).
// ============================================================
import { and, eq, isNull, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureDb } from "@/lib/db/ensure";
import { bookings, rooms, roomTypes } from "@/lib/db/schema";
import { isReservaActiva, todayISO } from "@/lib/booking/engine";
import { limpiezasPendientes, pedirLimpiezaPorSalida } from "./limpieza";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Una estancia tal como la muestra Recepción. */
export interface EstanciaPanel {
  id: string;
  nombre: string;
  whatsapp: string;
  huespedes: number;
  checkin: string;
  checkout: string;
  cuarto: string;
  habitacion: string;
  estado: string;
  total: number;
  pagado: number;
  checkinEn: string | null;
}

export interface RecepcionData {
  hoy: string;
  /** Llegan hoy (o debieron llegar y siguen dentro de sus fechas) y no han entrado. */
  llegadas: EstanciaPanel[];
  /** Ya hicieron check-in y no han salido. */
  hospedados: EstanciaPanel[];
}

export async function getRecepcion(): Promise<RecepcionData> {
  await ensureDb();
  const hoy = todayISO();
  const filas = await db
    .select({ b: bookings, cuarto: rooms.numero, habitacion: roomTypes.nombre })
    .from(bookings)
    .leftJoin(rooms, eq(bookings.roomId, rooms.id))
    .leftJoin(roomTypes, eq(rooms.roomTypeId, roomTypes.id))
    // Sin salir todavía, y que ya les tocaba llegar. Las que nunca hicieron
    // check-in desaparecen solas al pasar su fecha de salida.
    .where(and(isNull(bookings.checkoutEn), lte(bookings.checkin, hoy)))
    .orderBy(bookings.checkout, rooms.numero);

  const ahora = new Date();
  const vivas = filas.filter(({ b }) => isReservaActiva(b, ahora));
  const aPanel = ({ b, cuarto, habitacion }: (typeof filas)[number]): EstanciaPanel => ({
    id: b.id,
    nombre: b.nombre,
    whatsapp: b.whatsapp,
    huespedes: b.huespedes,
    checkin: b.checkin,
    checkout: b.checkout,
    cuarto: cuarto ?? "—",
    habitacion: habitacion ?? "—",
    estado: b.estado,
    total: b.total,
    pagado: b.montoPagado,
    checkinEn: b.checkinEn ? b.checkinEn.toISOString() : null,
  });
  return {
    hoy,
    llegadas: vivas.filter(({ b }) => !b.checkinEn && b.checkout > hoy).map(aPanel),
    hospedados: vivas.filter(({ b }) => b.checkinEn).map(aPanel),
  };
}

type Resultado =
  | { ok: true; porLimpiar?: string[] }
  | { ok: false; error: string };

export async function hacerCheckin(id: string): Promise<Resultado> {
  await ensureDb();
  if (!UUID.test(id)) return { ok: false, error: "Esa reserva ya no existe." };
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!b || !isReservaActiva(b, new Date()))
    return { ok: false, error: "Esa reserva ya no existe o está cancelada." };
  if (b.checkinEn) return { ok: false, error: "Esa reserva ya tiene check-in." };
  const hoy = todayISO();
  if (b.checkin > hoy)
    return { ok: false, error: "Todavía no es su fecha de llegada. Si llega antes, cambia las fechas en Reservas." };
  if (b.checkout <= hoy)
    return { ok: false, error: "Las fechas de esa reserva ya pasaron." };
  await db
    .update(bookings)
    // Quien entra al cuarto ya no es una reserva «pendiente» de confirmar.
    .set({ checkinEn: new Date(), ...(b.estado === "pendiente" ? { estado: "confirmada" } : {}) })
    .where(and(eq(bookings.id, id), isNull(bookings.checkinEn)));
  return { ok: true };
}

/** Check-out: marca la salida y deja el cuarto pendiente de limpieza. */
export async function hacerCheckout(id: string): Promise<Resultado> {
  await ensureDb();
  if (!UUID.test(id)) return { ok: false, error: "Esa reserva ya no existe." };
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!b) return { ok: false, error: "Esa reserva ya no existe." };
  if (!b.checkinEn) return { ok: false, error: "Esa reserva todavía no tiene check-in." };
  if (b.checkoutEn) return { ok: false, error: "Esa reserva ya tiene check-out." };
  const salio = await db
    .update(bookings)
    .set({ checkoutEn: new Date() })
    .where(and(eq(bookings.id, id), isNull(bookings.checkoutEn)))
    .returning({ id: bookings.id });
  if (salio.length > 0) await pedirLimpiezaPorSalida(b.roomId, b.id);
  // Lo que el panel enseña al terminar: todo lo que falta por limpiar hasta hoy.
  const hoy = todayISO();
  const pendientes = (await limpiezasPendientes()).filter((l) => l.fecha <= hoy);
  return { ok: true, porLimpiar: pendientes.map((l) => `${l.habitacion} (${l.cuarto})`) };
}

/** Deshace un check-in marcado por error (mientras no haya salido). */
export async function deshacerEstancia(id: string): Promise<Resultado> {
  await ensureDb();
  if (!UUID.test(id)) return { ok: false, error: "Esa reserva ya no existe." };
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!b || !b.checkinEn) return { ok: false, error: "Esa reserva no tiene check-in." };
  if (b.checkoutEn) return { ok: false, error: "Esa reserva ya salió: no se puede deshacer desde aquí." };
  await db.update(bookings).set({ checkinEn: null }).where(eq(bookings.id, id));
  return { ok: true };
}
