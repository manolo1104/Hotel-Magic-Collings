// ============================================================
// HABITACIONES DESDE EL PANEL — fotos, precios por persona, camas y descripción
//
// Gersay cambia aquí lo que antes solo se cambiaba con `npm run db:tarifas`:
// el precio de la noche según cuánta gente entra, las fotos, las camas y el
// texto de cada tipo.
//
//   · Los precios van por persona (posición 0 = 1 persona), igual que
//     `room_types.precios`. Cuántos precios hay = cuánta gente cabe, así que
//     guardar también fija `capacidad`. `tarifaBase` (el "desde" de portada y
//     /habitaciones) pasa a ser el más barato de la lista.
//   · Las fotos subidas viven en la tabla `fotos_subidas` y se sirven en
//     `/fotos/<id>.jpg`. Las de siempre (`/imagenes/…`) siguen en public/.
//   · Las camas van una por entrada (["king", "litera", "litera"]); los tipos
//     y cómo se escriben están en lib/camas.ts.
//   · Lo ya reservado no cambia: el total se congela en `bookings.total`.
// ============================================================
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureDb } from "@/lib/db/ensure";
import {
  appState,
  blocks,
  bookings,
  cleaningLog,
  fotosSubidas,
  limpiezas,
  otaChannels,
  quotes,
  rooms,
  roomTypes,
  seasons,
} from "@/lib/db/schema";
import { esTipoCama, type TipoCama } from "@/lib/camas";
import { HIDDEN_SLUGS, isReservaActiva, todayISO } from "./engine";

export const MAX_FOTOS = 12;
export const MAX_PERSONAS = 10;
const PRECIO_MIN = 100;
const PRECIO_MAX = 50_000;
const MAX_CAMAS = 12;
const DESCRIPCION_MIN = 20;
const DESCRIPCION_MAX = 600;
const NOMBRE_MIN = 3;
const NOMBRE_MAX = 60;
const MAX_AMENIDADES = 12;
const AMENIDAD_MAX = 60;
/** Clave de `app_state` donde viven las fotos del sitio (lib/sitio/fotos.ts). */
export const CLAVE_FOTOS_SITIO = "fotos_sitio";
// El navegador ya reduce la foto a ~300 KB antes de subirla; esto solo frena
// una subida sin reducir (Vercel corta las peticiones de más de 4.5 MB).
const MAX_BYTES = 3 * 1024 * 1024;

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const RE_ESTATICA = /^\/imagenes\/[a-z0-9._-]+\.(jpe?g|png|webp)$/i;
const RE_SUBIDA = /^\/fotos\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|webp)$/i;

type Resultado = { ok: true } | { ok: false; error: string };

/** Tipo real del archivo por sus primeros bytes (no por lo que diga el navegador). */
function tipoPorFirma(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

function urlDeFoto(id: string, tipo: string): string {
  return `/fotos/${id}.${EXTENSION[tipo] ?? "jpg"}`;
}

/** Id de una foto subida a partir de su URL; null si es de public/ o no es nuestra. */
function idDeUrl(url: string): string | null {
  return RE_SUBIDA.exec(url)?.[1]?.toLowerCase() ?? null;
}

// ── Fotos ───────────────────────────────────────────────────
export async function guardarFoto(
  buf: Buffer,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const tipo = tipoPorFirma(buf);
  if (!tipo) return { ok: false, error: "Ese archivo no es una foto JPG, PNG o WebP." };
  if (buf.length > MAX_BYTES)
    return { ok: false, error: "La foto pesa demasiado (máximo 3 MB)." };
  await ensureDb();
  const [fila] = await db
    .insert(fotosSubidas)
    .values({ tipo, datos: buf.toString("base64"), bytes: buf.length })
    .returning({ id: fotosSubidas.id });
  return { ok: true, url: urlDeFoto(fila.id, tipo) };
}

/** Lee una foto subida por su nombre de archivo (`<id>.jpg`). */
export async function leerFoto(
  archivo: string,
): Promise<{ tipo: string; datos: Buffer } | null> {
  const id = idDeUrl(`/fotos/${archivo}`);
  if (!id) return null;
  await ensureDb();
  const [fila] = await db
    .select({ tipo: fotosSubidas.tipo, datos: fotosSubidas.datos })
    .from(fotosSubidas)
    .where(eq(fotosSubidas.id, id))
    .limit(1);
  if (!fila) return null;
  return { tipo: fila.tipo, datos: Buffer.from(fila.datos, "base64") };
}

/**
 * Borra las fotos subidas que ya no usa ninguna habitación ni el sitio. Solo las de más de
 * un día: una foto recién subida todavía no está guardada en su habitación
 * (Gersay puede estar a media edición) y no hay que borrársela.
 */
export async function limpiarFotosHuerfanas(): Promise<void> {
  const viejas = await db
    .select({ id: fotosSubidas.id })
    .from(fotosSubidas)
    .where(lt(fotosSubidas.createdAt, sql`now() - interval '1 day'`));
  if (viejas.length === 0) return;
  const tipos = await db.select({ fotos: roomTypes.fotos }).from(roomTypes);
  const usadas = new Set(tipos.flatMap((t) => t.fotos.map(idDeUrl)));
  // Las fotos del sitio (portada, galería…) se guardan como JSON en app_state:
  // se busca cualquier `/fotos/<id>.ext` dentro del texto, sin importar la forma.
  const [sitio] = await db
    .select({ valor: appState.valor })
    .from(appState)
    .where(eq(appState.clave, CLAVE_FOTOS_SITIO))
    .limit(1);
  for (const m of (sitio?.valor ?? "").matchAll(/\/fotos\/([0-9a-f-]{36})\./gi))
    usadas.add(m[1].toLowerCase());
  const huerfanas = viejas.map((f) => f.id).filter((id) => !usadas.has(id));
  if (huerfanas.length > 0)
    await db.delete(fotosSubidas).where(inArray(fotosSubidas.id, huerfanas));
}

// ── Precios y fotos de un tipo ──────────────────────────────
function validarPrecios(precios: unknown): number[] | string {
  if (!Array.isArray(precios) || precios.length === 0)
    return "Pon al menos el precio para 1 persona.";
  if (precios.length > MAX_PERSONAS)
    return `El máximo es de ${MAX_PERSONAS} personas por habitación.`;
  const salida: number[] = [];
  for (const [i, p] of precios.entries()) {
    const n = Number(p);
    const quien = i === 0 ? "1 persona" : `${i + 1} personas`;
    if (!Number.isInteger(n) || n < PRECIO_MIN || n > PRECIO_MAX)
      return `El precio para ${quien} debe ser un número entero entre $${PRECIO_MIN} y $${PRECIO_MAX.toLocaleString("es-MX")}.`;
    salida.push(n);
  }
  return salida;
}

/**
 * Revisa una lista de fotos que llega del panel. `permitidas` = las de public/
 * (`/imagenes/…`) que esa lista puede traer; las subidas deben existir.
 */
export async function validarFotos(
  fotos: unknown,
  permitidas: readonly string[],
  limites: { min: number; max: number } = { min: 1, max: MAX_FOTOS },
): Promise<string[] | string> {
  if (!Array.isArray(fotos) || fotos.length < limites.min)
    return limites.min === 1
      ? "Deja al menos una foto: la primera es la portada en el sitio."
      : `Aquí van ${limites.min === limites.max ? "" : "al menos "}${limites.min} fotos.`;
  if (fotos.length > limites.max)
    return `Máximo ${limites.max} ${limites.max === 1 ? "foto" : "fotos"} aquí.`;
  const lista = fotos.map(String);
  if (new Set(lista).size !== lista.length) return "Hay una foto repetida.";

  const ids: string[] = [];
  for (const url of lista) {
    const id = idDeUrl(url);
    if (id) ids.push(id);
    // Las de public/ solo pueden ser las que la habitación ya tenía: el panel
    // no tiene forma de elegir otras, así que cualquier otra ruta es basura.
    else if (!RE_ESTATICA.test(url) || !permitidas.includes(url))
      return "Una de las fotos no es válida. Recarga la página e inténtalo de nuevo.";
  }
  if (ids.length > 0) {
    const existen = await db
      .select({ id: fotosSubidas.id })
      .from(fotosSubidas)
      .where(inArray(fotosSubidas.id, ids));
    if (existen.length !== new Set(ids).size)
      return "Una de las fotos ya no existe. Súbela otra vez.";
  }
  return lista;
}

function validarCamas(camas: unknown): TipoCama[] | string {
  if (!Array.isArray(camas) || camas.length === 0) return "Pon al menos una cama.";
  if (camas.length > MAX_CAMAS) return `Máximo ${MAX_CAMAS} camas por habitación.`;
  if (!camas.every(esTipoCama))
    return "Uno de los tipos de cama no es válido. Recarga la página e inténtalo de nuevo.";
  return camas;
}

/** El texto se muestra en un párrafo: los saltos de línea no se verían. */
function limpiarDescripcion(texto: unknown): string {
  return typeof texto === "string" ? texto.replace(/\s+/g, " ").trim() : "";
}

function validarNombre(nombre: unknown): { nombre: string } | string {
  const limpio = limpiarDescripcion(nombre);
  if (limpio.length < NOMBRE_MIN || limpio.length > NOMBRE_MAX)
    return `El nombre debe tener entre ${NOMBRE_MIN} y ${NOMBRE_MAX} letras.`;
  return { nombre: limpio };
}

function validarAmenidades(amenidades: unknown): string[] | string {
  if (!Array.isArray(amenidades)) return "Revisa la lista de lo que incluye.";
  const lista = [...new Set(amenidades.map(limpiarDescripcion).filter(Boolean))];
  if (lista.length > MAX_AMENIDADES)
    return `Máximo ${MAX_AMENIDADES} renglones en «Qué incluye».`;
  if (lista.some((a) => a.length > AMENIDAD_MAX))
    return `Cada renglón de «Qué incluye» debe tener ${AMENIDAD_MAX} letras o menos.`;
  return lista;
}

/** Lo que el panel manda al guardar o crear una habitación. */
export interface DatosHabitacion {
  nombre: unknown;
  precios: unknown;
  fotos: unknown;
  camas: unknown;
  descripcion: unknown;
  amenidades: unknown;
}

/** Valida todo junto; `fotosPermitidas` = las de public/ que ya eran suyas. */
async function validarDatos(input: DatosHabitacion, fotosPermitidas: readonly string[]) {
  const nombre = validarNombre(input.nombre);
  if (typeof nombre === "string") return nombre;
  const precios = validarPrecios(input.precios);
  if (typeof precios === "string") return precios;
  const fotos = await validarFotos(input.fotos, fotosPermitidas);
  if (typeof fotos === "string") return fotos;
  const camas = validarCamas(input.camas);
  if (typeof camas === "string") return camas;
  const amenidades = validarAmenidades(input.amenidades);
  if (typeof amenidades === "string") return amenidades;
  const descripcion = limpiarDescripcion(input.descripcion);
  if (descripcion.length < DESCRIPCION_MIN || descripcion.length > DESCRIPCION_MAX)
    return `La descripción debe tener entre ${DESCRIPCION_MIN} y ${DESCRIPCION_MAX} letras (lleva ${descripcion.length}).`;
  return {
    nombre: nombre.nombre,
    precios,
    capacidad: precios.length,
    tarifaBase: Math.min(...precios),
    fotos,
    camas,
    amenidades,
    descripcion,
  };
}

export async function actualizarHabitacion(id: string, input: DatosHabitacion): Promise<Resultado> {
  await ensureDb();
  const [actual] = await db.select().from(roomTypes).where(eq(roomTypes.id, id)).limit(1);
  if (!actual || actual.retirada) return { ok: false, error: "Esa habitación ya no existe." };
  if (HIDDEN_SLUGS.has(actual.slug))
    return { ok: false, error: "Esa habitación no se edita desde aquí." };

  const datos = await validarDatos(input, actual.fotos);
  if (typeof datos === "string") return { ok: false, error: datos };

  await db.update(roomTypes).set(datos).where(eq(roomTypes.id, id));
  await limpiarFotosHuerfanas();
  return { ok: true };
}

// ── Agregar, eliminar y separar habitaciones ────────────────
/** "Habitación Río Azul" → "habitacion-rio-azul". */
function aSlug(nombre: string): string {
  return (
    nombre
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "habitacion"
  );
}

/** Primer valor libre: `base`, `base-2`, `base-3`… */
function libre(base: string, usados: Set<string>): string {
  if (!usados.has(base)) return base;
  for (let n = 2; ; n++) if (!usados.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Número de cuarto para el calendario: iniciales del nombre + consecutivo. */
function numeroCuarto(slug: string, usados: Set<string>): string {
  const iniciales =
    slug
      .split("-")
      .filter((p) => p && p !== "habitacion")
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 3) || "H";
  for (let n = 1; ; n++) {
    const numero = `${iniciales}-${String(n).padStart(2, "0")}`;
    if (!usados.has(numero)) return numero;
  }
}

/** Crea una habitación nueva con UN cuarto, lista para venderse. */
export async function crearHabitacion(
  input: DatosHabitacion,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await ensureDb();
  const datos = await validarDatos(input, []);
  if (typeof datos === "string") return { ok: false, error: datos };

  const [tipos, cuartos] = await Promise.all([
    db.select({ slug: roomTypes.slug }).from(roomTypes),
    db.select({ numero: rooms.numero }).from(rooms),
  ]);
  const slug = libre(aSlug(datos.nombre), new Set([...tipos.map((t) => t.slug), ...HIDDEN_SLUGS]));
  const numero = numeroCuarto(slug, new Set(cuartos.map((c) => c.numero)));

  const id = await db.transaction(async (tx) => {
    const [tipo] = await tx
      .insert(roomTypes)
      .values({ slug, ...datos })
      .returning({ id: roomTypes.id });
    await tx.insert(rooms).values({ roomTypeId: tipo.id, numero });
    return tipo.id;
  });
  return { ok: true, id };
}

/**
 * Quita una habitación del sitio y del panel.
 *
 * No se puede si tiene reservas vigentes de hoy en adelante: primero hay que
 * cancelarlas o cambiarlas de habitación. Si nunca tuvo reservas ni
 * cotizaciones se borra de verdad; si las tuvo, se marca `retirada` y sus
 * cuartos se desactivan, porque el historial y el dinero cobrado cuelgan de
 * esas filas.
 */
export async function eliminarHabitacion(id: string): Promise<Resultado> {
  await ensureDb();
  const [tipo] = await db.select().from(roomTypes).where(eq(roomTypes.id, id)).limit(1);
  if (!tipo || tipo.retirada) return { ok: false, error: "Esa habitación ya no existe." };
  if (HIDDEN_SLUGS.has(tipo.slug))
    return { ok: false, error: "Esa habitación no se elimina desde aquí." };

  const cuartos = await db.select().from(rooms).where(eq(rooms.roomTypeId, id));
  const idsCuartos = cuartos.map((c) => c.id);

  if (idsCuartos.length > 0) {
    const proximas = await db
      .select({
        estado: bookings.estado,
        estadoPago: bookings.estadoPago,
        expiraEn: bookings.expiraEn,
      })
      .from(bookings)
      .where(and(inArray(bookings.roomId, idsCuartos), gte(bookings.checkout, todayISO())));
    const ahora = new Date();
    const vivas = proximas.filter((b) => isReservaActiva(b, ahora)).length;
    if (vivas > 0)
      return {
        ok: false,
        error: `Esta habitación tiene ${vivas === 1 ? "1 reserva vigente" : `${vivas} reservas vigentes`}. Cancélala${vivas === 1 ? "" : "s"} o cámbiala${vivas === 1 ? "" : "s"} de habitación en Reservas antes de eliminarla.`,
      };
  }

  const cuenta = async (
    tabla: typeof bookings | typeof otaChannels | typeof cleaningLog | typeof limpiezas,
  ) =>
    idsCuartos.length === 0
      ? 0
      : (await db.select({ id: tabla.id }).from(tabla).where(inArray(tabla.roomId, idsCuartos)).limit(1))
          .length;
  const [conReservas, conCanales, conLimpieza, conBitacora, conCotizaciones] = await Promise.all([
    cuenta(bookings),
    cuenta(otaChannels),
    cuenta(cleaningLog),
    cuenta(limpiezas),
    db.select({ id: quotes.id }).from(quotes).where(eq(quotes.roomTypeId, id)).limit(1),
  ]);
  const conHistorial =
    conReservas + conCanales + conLimpieza + conBitacora + conCotizaciones.length > 0;

  await db.transaction(async (tx) => {
    // Los bloqueos y las temporadas de una habitación que ya no existe sobran.
    if (idsCuartos.length > 0) await tx.delete(blocks).where(inArray(blocks.roomId, idsCuartos));
    await tx.delete(seasons).where(eq(seasons.roomTypeId, id));
    if (conHistorial) {
      await tx.update(rooms).set({ activa: false }).where(eq(rooms.roomTypeId, id));
      await tx.update(roomTypes).set({ retirada: true }).where(eq(roomTypes.id, id));
    } else {
      await tx.delete(rooms).where(eq(rooms.roomTypeId, id));
      await tx.delete(roomTypes).where(eq(roomTypes.id, id));
    }
  });
  await limpiarFotosHuerfanas();
  return { ok: true };
}

/**
 * Convierte una categoría con varios cuartos iguales (p. ej. 3 Junior King) en
 * habitaciones independientes, una por cuarto, para que cada una tenga su
 * nombre, sus fotos y sus precios.
 *
 * El primer cuarto se queda en la categoría original (conserva su enlace
 * `/buscar?tipo=<slug>` y sus cotizaciones); cada uno de los demás pasa a una
 * copia. Los cuartos NO cambian de id, así que reservas y bloqueos siguen en
 * su lugar. Las temporadas propias de la categoría se copian a cada una.
 */
export async function separarHabitacion(id: string): Promise<Resultado> {
  await ensureDb();
  const [tipo] = await db.select().from(roomTypes).where(eq(roomTypes.id, id)).limit(1);
  if (!tipo || tipo.retirada) return { ok: false, error: "Esa habitación ya no existe." };
  if (HIDDEN_SLUGS.has(tipo.slug))
    return { ok: false, error: "Esa habitación no se separa desde aquí." };

  const cuartos = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.roomTypeId, id), eq(rooms.activa, true)))
    .orderBy(rooms.numero);
  if (cuartos.length < 2) return { ok: false, error: "Esta habitación ya es independiente." };

  const [tipos, temporadas] = await Promise.all([
    db.select({ slug: roomTypes.slug, nombre: roomTypes.nombre }).from(roomTypes),
    db.select().from(seasons).where(eq(seasons.roomTypeId, id)),
  ]);
  const slugs = new Set([...tipos.map((t) => t.slug), ...HIDDEN_SLUGS]);
  const nombres = new Set(tipos.map((t) => t.nombre));
  const nombreLibre = (n: number): string => {
    for (let k = n; ; k++) {
      const nombre = `${tipo.nombre} ${k}`.slice(-NOMBRE_MAX);
      if (!nombres.has(nombre)) {
        nombres.add(nombre);
        return nombre;
      }
    }
  };

  await db.transaction(async (tx) => {
    await tx.update(roomTypes).set({ nombre: nombreLibre(1) }).where(eq(roomTypes.id, id));
    for (const [i, cuarto] of cuartos.slice(1).entries()) {
      const slug = libre(`${tipo.slug}-${i + 2}`, slugs);
      slugs.add(slug);
      const [copia] = await tx
        .insert(roomTypes)
        .values({
          slug,
          nombre: nombreLibre(i + 2),
          descripcion: tipo.descripcion,
          capacidad: tipo.capacidad,
          tarifaBase: tipo.tarifaBase,
          precios: [...tipo.precios],
          amenidades: [...tipo.amenidades],
          fotos: [...tipo.fotos],
          camas: [...tipo.camas],
        })
        .returning({ id: roomTypes.id });
      await tx.update(rooms).set({ roomTypeId: copia.id }).where(eq(rooms.id, cuarto.id));
      if (temporadas.length > 0)
        await tx.insert(seasons).values(
          temporadas.map((t) => ({
            nombre: t.nombre,
            desde: t.desde,
            hasta: t.hasta,
            roomTypeId: copia.id,
            tipoAjuste: t.tipoAjuste,
            valor: t.valor,
            activa: t.activa,
          })),
        );
    }
  });
  return { ok: true };
}
