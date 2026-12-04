// ============================================================
// FOTOS DEL SITIO — qué lugares hay y con qué fotos arrancan
//
// Sin base de datos a propósito: lo usa el panel en el navegador. La lectura y
// el guardado están en lib/sitio/fotos.ts.
//
// Cada «lugar» es un sitio de la web donde sale una foto o una lista de fotos
// que Gersay cambia en /admin/sitio. Mientras no guarde nada, se ven las de
// siempre (public/imagenes).
// ============================================================

export interface LugarFotos {
  clave: "portada" | "mosaico" | "cierre" | "nosotros" | "galeria";
  titulo: string;
  ayuda: string;
  min: number;
  max: number;
}

export const LUGARES: readonly LugarFotos[] = [
  {
    clave: "portada",
    titulo: "Portada del inicio",
    ayuda:
      "La foto grande de fondo que se ve al abrir el sitio. Lleva texto encima: funciona mejor una foto horizontal, amplia y con luz.",
    min: 1,
    max: 1,
  },
  {
    clave: "mosaico",
    titulo: "Mosaico del inicio",
    ayuda:
      "Las 8 fotos de «Un vistazo a Magic Collinn», en la página de inicio. Siempre son 8: usa «Cambiar» para sustituir una.",
    min: 8,
    max: 8,
  },
  {
    clave: "cierre",
    titulo: "Fondo de «¿Listo para tu escapada?»",
    ayuda: "La foto de fondo del último bloque del inicio, antes del pie de página.",
    min: 1,
    max: 1,
  },
  {
    clave: "nosotros",
    titulo: "Página Nosotros",
    ayuda: "La foto que acompaña el texto de «Un hotel que se siente como casa».",
    min: 1,
    max: 1,
  },
  {
    clave: "galeria",
    titulo: "Página Galería",
    ayuda:
      "Todas las fotos de la página Galería, en este orden. Puedes agregar, quitar y reordenar.",
    min: 4,
    max: 40,
  },
];

export type FotosSitio = Record<LugarFotos["clave"], string[]>;

export const FOTOS_SITIO_DEFECTO: FotosSitio = {
  portada: ["/imagenes/fachada-jardin.jpg"],
  mosaico: [
    "/imagenes/corredor-arcos-jardin.jpg",
    "/imagenes/doble-queen-2.jpg",
    "/imagenes/king-2.jpg",
    "/imagenes/porche-plantas.jpg",
    "/imagenes/fachada-esquina.jpg",
    "/imagenes/matrimonial-1.jpg",
    "/imagenes/patio-empedrado.jpg",
    "/imagenes/corredor-habitaciones.jpg",
  ],
  cierre: ["/imagenes/doble-queen-2.jpg"],
  nosotros: ["/imagenes/corredor-arcos.jpg"],
  galeria: [
    "/imagenes/fachada-jardin.jpg",
    "/imagenes/corredor-arcos-jardin.jpg",
    "/imagenes/fachada-esquina.jpg",
    "/imagenes/entrada-noche.jpg",
    "/imagenes/porche-plantas.jpg",
    "/imagenes/corredor-habitaciones.jpg",
    "/imagenes/patio-empedrado.jpg",
    "/imagenes/fachada-calle.jpg",
    "/imagenes/king-2.jpg",
    "/imagenes/king-1.jpg",
    "/imagenes/king-3.jpg",
    "/imagenes/matrimonial-1.jpg",
    "/imagenes/matrimonial-2.jpg",
    "/imagenes/matrimonial-3.jpg",
    "/imagenes/doble-queen-2.jpg",
    "/imagenes/doble-queen-1.jpg",
    "/imagenes/doble-queen-3.jpg",
    "/imagenes/doble-queen-4.jpg",
    "/imagenes/doble-queen-5.jpg",
    "/imagenes/doble-queen-7.jpg",
    "/imagenes/doble-queen-8.jpg",
    "/imagenes/depa-matrimonial-2.jpg",
    "/imagenes/depa-queen-1.jpg",
    "/imagenes/patio-estacionamiento.jpg",
  ],
};

// Qué se ve en cada foto de siempre (texto alternativo: lo leen Google y los
// lectores de pantalla). Las que sube Gersay llevan un texto general.
const ALT: Record<string, string> = {
  "/imagenes/fachada-jardin.jpg":
    "Fachada y jardín del Hotel Magic Collinn",
  "/imagenes/corredor-arcos-jardin.jpg":
    "Corredor de arcos amarillos con plantas y vista al jardín",
  "/imagenes/fachada-esquina.jpg":
    "Fachada del hotel en la esquina de Francisco I. Madero, Axtla de Terrazas",
  "/imagenes/entrada-noche.jpg":
    "Entrada del hotel iluminada de noche",
  "/imagenes/porche-plantas.jpg":
    "Pórtico del hotel lleno de plantas colgantes",
  "/imagenes/corredor-habitaciones.jpg":
    "Corredor con acceso a las habitaciones y sillones de descanso",
  "/imagenes/patio-empedrado.jpg":
    "Patio empedrado del hotel con setos recortados",
  "/imagenes/fachada-calle.jpg":
    "Entrada del Hotel Magic Collinn desde la calle",
  "/imagenes/king-2.jpg":
    "Habitación Junior King con salita, pantalla y salida al balcón",
  "/imagenes/king-1.jpg":
    "Cama King Size con cabecera de ratán en la habitación Junior King",
  "/imagenes/king-3.jpg":
    "Habitación Junior King con clóset y tocador",
  "/imagenes/matrimonial-1.jpg":
    "Habitación Matrimonial con tocador y espejo",
  "/imagenes/matrimonial-2.jpg":
    "Habitación Matrimonial con pantalla y salida al balcón",
  "/imagenes/matrimonial-3.jpg":
    "Detalle de la habitación Matrimonial con clóset",
  "/imagenes/doble-queen-2.jpg":
    "Habitación Master Queen con dos camas Queen Size y tocador",
  "/imagenes/doble-queen-1.jpg":
    "Habitación Master Queen con dos camas y pantalla",
  "/imagenes/doble-queen-3.jpg":
    "Habitación Master Queen con salita y salida al corredor",
  "/imagenes/doble-queen-4.jpg":
    "Habitación Master Queen amplia con sofá",
  "/imagenes/doble-queen-5.jpg":
    "Habitación Master Queen con dos camas y tocador",
  "/imagenes/doble-queen-7.jpg":
    "Habitación Master Queen, vista general",
  "/imagenes/doble-queen-8.jpg":
    "Habitación Master Queen con sala de estar",
  "/imagenes/depa-matrimonial-2.jpg":
    "Recámara de la Suite con dos camas matrimoniales",
  "/imagenes/depa-queen-1.jpg":
    "Recámara de la Suite con cama Queen Size",
  "/imagenes/patio-estacionamiento.jpg":
    "Patio con estacionamiento techado del hotel",
  "/imagenes/corredor-arcos.jpg": "Corredor de arcos del Hotel Magic Collinn",
};

const ALT_GENERAL = "Hotel Magic Collinn, en el centro de Axtla de Terrazas";

export function altDeFoto(src: string): string {
  return ALT[src] ?? ALT_GENERAL;
}
