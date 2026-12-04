// ============================================================
// FOTOS DEL SITIO — lectura y guardado (panel /admin/sitio)
//
// Se guardan como JSON en `app_state` (clave `fotos_sitio`). Las fotos subidas
// viven en `fotos_subidas`, igual que las de las habitaciones; la limpieza de
// fotos sin usar (lib/booking/habitaciones.ts) lee este mismo JSON.
// ============================================================
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureDb } from "@/lib/db/ensure";
import { appState } from "@/lib/db/schema";
import {
  CLAVE_FOTOS_SITIO,
  limpiarFotosHuerfanas,
  validarFotos,
} from "@/lib/booking/habitaciones";
import { FOTOS_SITIO_DEFECTO, LUGARES, type FotosSitio } from "./fotos-def";

const ESTATICAS = [...new Set(Object.values(FOTOS_SITIO_DEFECTO).flat())];

/**
 * Las fotos de cada lugar del sitio. Lo que no se haya guardado (o esté
 * incompleto) cae a las fotos de siempre: el sitio nunca se queda sin foto.
 * `cache` = una sola consulta por página aunque la pidan varios bloques.
 */
export const getFotosSitio = cache(async (): Promise<FotosSitio> => {
  await ensureDb();
  const [fila] = await db
    .select({ valor: appState.valor })
    .from(appState)
    .where(eq(appState.clave, CLAVE_FOTOS_SITIO))
    .limit(1);
  let guardado: Record<string, unknown> = {};
  try {
    guardado = fila?.valor ? (JSON.parse(fila.valor) as Record<string, unknown>) : {};
  } catch {
    guardado = {};
  }
  const salida = { ...FOTOS_SITIO_DEFECTO };
  for (const lugar of LUGARES) {
    const lista = guardado[lugar.clave];
    if (
      Array.isArray(lista) &&
      lista.length >= lugar.min &&
      lista.length <= lugar.max &&
      lista.every((f) => typeof f === "string")
    )
      salida[lugar.clave] = lista as string[];
  }
  return salida;
});

/** Guarda las fotos de UN lugar (los demás no se tocan). */
export async function guardarFotosSitio(
  clave: unknown,
  fotos: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const lugar = LUGARES.find((l) => l.clave === clave);
  if (!lugar) return { ok: false, error: "Ese lugar del sitio no existe." };
  await ensureDb();
  const lista = await validarFotos(fotos, ESTATICAS, { min: lugar.min, max: lugar.max });
  if (typeof lista === "string") return { ok: false, error: lista };

  const actual = await getFotosSitio();
  const valor = JSON.stringify({ ...actual, [lugar.clave]: lista });
  await db
    .insert(appState)
    .values({ clave: CLAVE_FOTOS_SITIO, valor })
    .onConflictDoUpdate({ target: appState.clave, set: { valor, updatedAt: new Date() } });
  await limpiarFotosHuerfanas();
  return { ok: true };
}
