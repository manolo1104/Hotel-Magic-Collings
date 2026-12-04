// ============================================================
// ESQUEMA DRIZZLE — inventario, disponibilidad y reservas
// Postgres en producción · PGlite (embebido) en desarrollo.
// Magic Collinn tiene su PROPIA base de datos (no comparte con mi-hotel).
// ============================================================
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  date,
  timestamp,
  jsonb,
  serial,
} from "drizzle-orm/pg-core";

// 2 registros: "sencilla", "doble"
export const roomTypes = pgTable("room_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(), // "sencilla" | "doble"
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion").notNull(),
  capacidad: integer("capacidad").notNull(),
  // Precio "desde" (el de 1 persona). Es lo que se muestra donde todavía no se
  // sabe cuánta gente viene: portada, /habitaciones, schema.org.
  tarifaBase: integer("tarifa_base").notNull(), // MXN por noche
  // Precio por noche SEGÚN CUÁNTA GENTE se hospeda, que es como cobra el hotel:
  // posición 0 = 1 persona, posición 1 = 2 personas, etc.
  // Ej. Doble Queen = [1200, 1200, 1320, 1440]. Vacío = se usa tarifaBase.
  precios: integer("precios").array().notNull().default([]),
  amenidades: text("amenidades").array().notNull().default([]),
  fotos: text("fotos").array().notNull().default([]),
  // Una entrada por cama: ["king", "litera", "litera"]. Tipos y textos en
  // lib/camas.ts; Gersay las cambia en /admin/habitaciones.
  camas: text("camas").array().notNull().default([]),
  // Id de la "habitación" equivalente en Beds24 (el channel manager). Beds24
  // trabaja por TIPO con un número de unidades (qty), igual que nosotros, así
  // que el emparejamiento va aquí y no en cada cuarto físico. null = sin conectar.
  beds24RoomId: integer("beds24_room_id"),
  // «Eliminar habitación» en el panel cuando ya tuvo reservas: sus filas no se
  // pueden borrar (cuelgan de ellas reservas y dinero cobrado), así que se
  // marca retirada y deja de salir en el sitio y en el panel.
  retirada: boolean("retirada").notNull().default(false),
});

// 6 registros físicos (3 sencillas + 3 dobles)
export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomTypeId: uuid("room_type_id")
    .notNull()
    .references(() => roomTypes.id),
  numero: text("numero").notNull(),
  activa: boolean("activa").notNull().default(true),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  checkin: date("checkin", { mode: "string" }).notNull(),
  checkout: date("checkout", { mode: "string" }).notNull(),
  huespedes: integer("huespedes").notNull(),
  nombre: text("nombre").notNull(),
  whatsapp: text("whatsapp").notNull(),
  email: text("email"),
  // pendiente | confirmada | cancelada | expirada
  estado: text("estado").notNull().default("pendiente"),
  total: integer("total").notNull(), // MXN (precio total de la estancia)

  // ── Pago en línea (Mercado Pago) ───────────────────────────
  // no_iniciado (reserva por WhatsApp) | iniciado (esperando pago) |
  // pagado | rechazado | reembolsado | expirado
  estadoPago: text("estado_pago").notNull().default("no_iniciado"),
  modalidadPago: text("modalidad_pago"), // total | anticipo
  // CÓMO pagó, no cuánto: efectivo, transferencia, tarjeta… Lo llena el panel
  // cuando el cobro ocurre fuera de línea; el checkout web pone "mercado_pago".
  formaPago: text("forma_pago").notNull().default(""),
  montoACobrar: integer("monto_a_cobrar"), // MXN a cobrar en línea
  montoPagado: integer("monto_pagado").notNull().default(0), // MXN acreditados
  saldoPendiente: integer("saldo_pendiente"), // MXN a pagar en el hotel
  mpPreferenceId: text("mp_preference_id"),
  mpPaymentId: text("mp_payment_id"),
  mpStatus: text("mp_status"), // status crudo de Mercado Pago
  pagadoEn: timestamp("pagado_en"),
  expiraEn: timestamp("expira_en"), // hold del cuarto mientras paga
  koraPushedAt: timestamp("kora_pushed_at"), // idempotencia push a Kora
  emailsSentAt: timestamp("emails_sent_at"), // idempotencia de correos

  // ── Channel manager (Beds24 → Booking.com) ─────────────────
  // id de esta reserva DENTRO de Beds24 (null = todavía no se ha subido).
  beds24BookingId: integer("beds24_booking_id"),
  // Último estado que logramos dejar en Beds24: confirmed | cancelled.
  // El reloj compara este valor con el estado deseado y reconcilia lo que falte,
  // así una subida fallida se reintenta sola en la siguiente corrida.
  beds24Estado: text("beds24_estado"),
  beds24SyncedAt: timestamp("beds24_synced_at"),
  beds24Error: text("beds24_error"), // último error, para verlo en el panel

  // ── Recepción (/admin/recepcion) ───────────────────────────
  // Cuándo ENTRÓ y cuándo SALIÓ de verdad el huésped (no las fechas reservadas).
  checkinEn: timestamp("checkin_en"),
  checkoutEn: timestamp("checkout_en"),

  // Origen de la reserva: web | whatsapp | manual | booking | expedia
  origen: text("origen").notNull().default("web"),
  notas: text("notas").notNull().default(""), // notas internas del hotel
  // "¿De dónde nos conociste?" — respuesta opcional del huésped al reservar
  nosConociste: text("nos_conociste").notNull().default(""),

  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// PANEL /admin — cotizaciones, bloqueos, CRM, operaciones, OTA
// ============================================================

// Cotizaciones/presupuestos simples (habitación + fechas + precio + notas)
export const quotes = pgTable("quotes", {
  id: uuid("id").primaryKey().defaultRandom(),
  cliente: text("cliente").notNull(),
  telefono: text("telefono").notNull(),
  email: text("email"),
  roomTypeId: uuid("room_type_id").references(() => roomTypes.id),
  slug: text("slug"), // tipo cotizado (redundante para mostrar sin join)
  checkin: date("checkin", { mode: "string" }).notNull(),
  checkout: date("checkout", { mode: "string" }).notNull(),
  huespedes: integer("huespedes").notNull().default(1),
  noches: integer("noches").notNull(),
  precioTotal: integer("precio_total").notNull(), // MXN, editable
  notas: text("notas").notNull().default(""),
  estado: text("estado").notNull().default("borrador"), // borrador|enviada|aceptada|expirada
  bookingId: uuid("booking_id").references(() => bookings.id), // al convertir
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Canales OTA (Booking/Expedia) que aportan bloqueos vía iCal
export const otaChannels = pgTable("ota_channels", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  platform: text("platform").notNull().default("booking"), // booking|expedia
  icalUrl: text("ical_url").notNull(),
  activo: boolean("activo").notNull().default(true),
  lastSync: timestamp("last_sync"),
  lastStatus: text("last_status").default("pending"), // ok|error|pending
  blocksFound: integer("blocks_found").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Bloqueos de cuarto (manuales, mantenimiento u OTA)
export const blocks = pgTable("blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  checkin: date("checkin", { mode: "string" }).notNull(),
  checkout: date("checkout", { mode: "string" }).notNull(),
  motivo: text("motivo").notNull().default("manual"), // manual|mantenimiento|ota
  origen: text("origen"), // booking|expedia|null
  otaChannelId: uuid("ota_channel_id").references(() => otaChannels.id),
  uid: text("uid"), // UID del VEVENT (idempotencia)
  nota: text("nota").notNull().default(""),
  // Bloqueo espejo en Beds24 (reserva con status "black"): cierra la fecha
  // también en Booking cuando el hotel bloquea por mantenimiento.
  beds24BookingId: integer("beds24_booking_id"),
  beds24Estado: text("beds24_estado"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Cola de bajas pendientes en Beds24. Cuando el panel BORRA un bloqueo, la fila
// desaparece y con ella el id de Beds24; sin esta lápida, la fecha se quedaría
// cerrada en Booking para siempre. El reloj vacía la cola.
// ── TEMPORADAS (precios por rango de fechas) ────────────────
// Sube o baja la tarifa de ciertas noches sin tocar el precio de lista:
// Xantolo, Semana Santa, un puente, o una promoción de temporada baja.
//
// `desde`/`hasta` son NOCHES, las dos inclusive: una temporada del 31 oct al
// 2 nov encarece las noches del 31, el 1 y el 2. Se eligió así porque el hotel
// piensa en "del 31 al 2", no en fechas de salida.
//
// `roomTypeId` nulo = aplica a TODAS las categorías. Una temporada con
// categoría le gana a una general en la misma noche, y entre dos iguales gana
// la más reciente: NUNCA se encima un ajuste sobre otro.
export const seasons = pgTable("seasons", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: text("nombre").notNull(), // "Xantolo 2026", "Temporada baja"
  desde: date("desde", { mode: "string" }).notNull(),
  hasta: date("hasta", { mode: "string" }).notNull(),
  roomTypeId: uuid("room_type_id").references(() => roomTypes.id),
  // "porcentaje" → `valor` es % sobre la tarifa (+20 sube, -15 baja)
  // "precio"     → `valor` es el precio FIJO de la noche en MXN
  tipoAjuste: text("tipo_ajuste").notNull().default("porcentaje"),
  valor: integer("valor").notNull(),
  activa: boolean("activa").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const beds24Cola = pgTable("beds24_cola", {
  id: uuid("id").primaryKey().defaultRandom(),
  beds24BookingId: integer("beds24_booking_id").notNull(),
  intentos: integer("intentos").notNull().default(0),
  ultimoError: text("ultimo_error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Estado del sistema en pares clave/valor (p. ej. hasta cuándo se leyeron las
// reservas de Beds24). Evita releer todo el historial en cada corrida.
export const appState = pgTable("app_state", {
  clave: text("clave").primaryKey(),
  valor: text("valor").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Notas CRM por huésped (clave = email en minúsculas)
export const guestNotes = pgTable("guest_notes", {
  email: text("email").primaryKey(),
  notas: text("notas").notNull().default(""),
  // Momento en que el panel "eliminó" la ficha del cliente. La ficha no es una
  // fila: se arma sumando las reservas del mismo correo, así que borrarla de
  // verdad exigiría borrar reservas (y con ellas el dinero cobrado). En vez de
  // eso se apunta la fecha: la ficha se esconde, y vuelve a aparecer sola si el
  // huésped reserva de nuevo (una reserva posterior a esta marca).
  ocultoDesde: timestamp("oculto_desde"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Bitácora de limpieza por cuarto y día
export const cleaningLog = pgTable("cleaning_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  fecha: date("fecha", { mode: "string" }).notNull(),
  turno: text("turno").notNull().default("manana"), // manana|tarde
  personal: text("personal").notNull().default(""),
  itemsCompletados: text("items_completados").array().notNull().default([]),
  itemsPendientes: text("items_pendientes").array().notNull().default([]),
  observaciones: text("observaciones").notNull().default(""),
  estado: text("estado").notNull().default("en_proceso"), // en_proceso|completo|incompleto
  completadoEn: timestamp("completado_en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Tareas de mantenimiento preventivo
export const maintenanceTasks = pgTable("maintenance_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  ambito: text("ambito").notNull(), // 'hotel' o número de cuarto ('101'…)
  tarea: text("tarea").notNull(),
  frecuenciaDias: integer("frecuencia_dias").notNull().default(30),
  ultimaVez: date("ultima_vez", { mode: "string" }),
  proximaVez: date("proxima_vez", { mode: "string" }),
  notas: text("notas").notNull().default(""),
  responsable: text("responsable").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================================
// BOT DE WHATSAPP — el puente (bot-whatsapp/, Railway) manda los mensajes a
// /api/bot/*; aquí vive la memoria de cada plática y lo que el bot cotizó.
// ============================================================

// Una fila por chat de WhatsApp. `chatId` es el id que da WhatsApp (…@c.us o
// …@lid): con @lid el teléfono real no siempre se ve, por eso va aparte.
export const botChats = pgTable("bot_chats", {
  chatId: text("chat_id").primaryKey(),
  telefono: text("telefono").notNull().default(""), // 12 dígitos (52…) si se conoce
  nombre: text("nombre").notNull().default(""), // nombre del perfil de WhatsApp
  // Sesión vigente. Tras 24 h sin mensajes se abre otra: el historial nunca se
  // recorta (Haiku 5.5 rechaza historiales editados), se empieza uno nuevo.
  sesion: integer("sesion").notNull().default(1),
  // Mientras sea futuro el bot no contesta en este chat (lo atiende una persona).
  pausadoHasta: timestamp("pausado_hasta"),
  ultimoMensajeEn: timestamp("ultimo_mensaje_en").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Historial SOLO-AGREGAR: cada mensaje tal cual se mandó/recibió de la API
// (incluidos bloques de razonamiento y de herramientas). `orden` fija el orden
// aunque dos filas caigan en el mismo milisegundo.
export const botMensajes = pgTable("bot_mensajes", {
  orden: serial("orden").primaryKey(),
  chatId: text("chat_id").notNull(),
  sesion: integer("sesion").notNull(),
  rol: text("rol").notNull(), // user | assistant
  contenido: jsonb("contenido").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Cotización hecha por el bot. Aparta una reserva por cuarto (origen
// 'whatsapp', hold con `expira_en`) y guarda aquí el folio que ve el huésped.
export const botCotizaciones = pgTable("bot_cotizaciones", {
  folio: text("folio").primaryKey(), // MC-XXXX
  chatId: text("chat_id").notNull(),
  telefono: text("telefono").notNull().default(""),
  nombre: text("nombre").notNull(),
  email: text("email"),
  checkin: date("checkin", { mode: "string" }).notNull(),
  checkout: date("checkout", { mode: "string" }).notNull(),
  noches: integer("noches").notNull(),
  huespedes: integer("huespedes").notNull(),
  // [{ slug, nombre, huespedes, total, bookingId }]
  habitaciones: jsonb("habitaciones").notNull(),
  total: integer("total").notNull(),
  anticipo: integer("anticipo").notNull(),
  saldo: integer("saldo").notNull(),
  // vigente | comprobante | confirmada | reemplazada | vencida | cancelada
  estado: text("estado").notNull().default("vigente"),
  apartadoHasta: timestamp("apartado_hasta").notNull(),
  comprobanteEn: timestamp("comprobante_en"),
  comprobanteNota: text("comprobante_nota").notNull().default(""),
  recordatorioEn: timestamp("recordatorio_en"),
  confirmadaEn: timestamp("confirmada_en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Mensajes que el sitio quiere mandar por WhatsApp sin que el huésped haya
// escrito (confirmación desde el panel, recordatorios). El puente los recoge.
export const botSalida = pgTable("bot_salida", {
  id: uuid("id").primaryKey().defaultRandom(),
  chatId: text("chat_id").notNull(),
  texto: text("texto").notNull(),
  motivo: text("motivo").notNull().default(""),
  enviarDespues: timestamp("enviar_despues").notNull().defaultNow(),
  enviadoEn: timestamp("enviado_en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Fotos de habitación que Gersay sube desde el panel (/admin/habitaciones).
// Viven en la BASE y no en disco porque en Vercel el sistema de archivos es de
// solo lectura. Se guardan en base64 (texto) y no en bytea a propósito: así se
// leen igual con postgres.js (producción) que con PGlite (local). El navegador
// las reduce antes de subirlas (~300 KB cada una), y `/fotos/[archivo]` las
// sirve con caché de un año: la base casi no se vuelve a leer.
export const fotosSubidas = pgTable("fotos_subidas", {
  id: uuid("id").primaryKey().defaultRandom(),
  tipo: text("tipo").notNull(), // "image/jpeg" | "image/png" | "image/webp"
  datos: text("datos").notNull(), // base64
  bytes: integer("bytes").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Limpiezas de cada cuarto (/admin/limpieza): las pendientes y la bitácora de
// las ya hechas viven en la misma tabla. Una pendiente nace sola al hacer
// check-out (`motivo` = "salida") o la agenda el hotel ("programada").
export const limpiezas = pgTable("limpiezas", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  bookingId: uuid("booking_id").references(() => bookings.id), // la salida que la originó
  motivo: text("motivo").notNull().default("programada"), // salida | programada
  fecha: date("fecha", { mode: "string" }).notNull(), // para qué día es
  estado: text("estado").notNull().default("pendiente"), // pendiente | hecha
  // Qué se hizo, con las claves de lib/operacion/limpieza-def.ts
  tareas: text("tareas").array().notNull().default([]),
  personal: text("personal").notNull().default(""), // quién la hizo
  notas: text("notas").notNull().default(""),
  hechaEn: timestamp("hecha_en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Limpieza = typeof limpiezas.$inferSelect;
export type RoomType = typeof roomTypes.$inferSelect;
export type Room = typeof rooms.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;
export type Quote = typeof quotes.$inferSelect;
export type NewQuote = typeof quotes.$inferInsert;
export type Block = typeof blocks.$inferSelect;
export type OtaChannel = typeof otaChannels.$inferSelect;
export type Beds24Pendiente = typeof beds24Cola.$inferSelect;
export type GuestNote = typeof guestNotes.$inferSelect;
export type CleaningLog = typeof cleaningLog.$inferSelect;
export type MaintenanceTask = typeof maintenanceTasks.$inferSelect;
export type BotChat = typeof botChats.$inferSelect;
export type BotCotizacion = typeof botCotizaciones.$inferSelect;
