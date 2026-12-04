"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, RefreshCw, Star, Trash2 } from "lucide-react";

// Lado mayor de la foto que se sube. Es el ancho más grande que sirve el sitio
// (deviceSizes en next.config): más grande no se ve mejor, solo pesa más.
const LADO_MAX = 1920;

/**
 * Reduce la foto en el navegador antes de subirla: una del celular pesa 3–8 MB
 * y Vercel corta las peticiones de más de 4.5 MB. Sale en JPEG de ~300 KB.
 */
async function reducirFoto(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error(`No pude abrir «${file.name}». Prueba con una foto JPG o PNG.`);
  const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`No pude preparar «${file.name}».`))),
      "image/jpeg",
      0.82,
    ),
  );
}

async function subirFoto(archivo: File): Promise<string> {
  const cuerpo = new FormData();
  cuerpo.append("foto", await reducirFoto(archivo), "foto.jpg");
  const res = await fetch("/api/admin/fotos", { method: "POST", body: cuerpo });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error ?? "No se pudo subir la foto.");
  return data.url as string;
}

/**
 * Cuadrícula de fotos editable: subir, cambiar una por otra, ordenar y quitar.
 * La usan las habitaciones y las fotos del sitio. Solo maneja la lista: guardar
 * le toca a quien la usa.
 */
export function EditorFotos({
  fotos,
  onChange,
  min = 1,
  max,
  nombre,
  conPortada = false,
  amplio = false,
  onError,
  onSubiendo,
}: {
  fotos: string[];
  /** Recibe una función porque las subidas terminan una por una. */
  onChange: (cambio: (fotos: string[]) => string[]) => void;
  min?: number;
  max: number;
  /** Para el texto alternativo: «Habitación Río, foto 2». */
  nombre: string;
  /** Marca la primera como «Portada» y ofrece la estrella. */
  conPortada?: boolean;
  /** La cuadrícula ocupa todo el ancho de la página: caben 4 por fila. */
  amplio?: boolean;
  onError: (mensaje: string | null) => void;
  onSubiendo?: (subiendo: boolean) => void;
}) {
  const [subiendo, setSubiendo] = useState(0);
  const agregarRef = useRef<HTMLInputElement>(null);
  const cambiarRef = useRef<HTMLInputElement>(null);
  const posicionRef = useRef(0);
  const unaSola = max === 1;

  function contar(delta: number) {
    setSubiendo((n) => {
      const sigue = n + delta;
      onSubiendo?.(sigue > 0);
      return sigue;
    });
  }

  function mover(i: number, a: number) {
    onError(null);
    onChange((f) => {
      const copia = [...f];
      const [foto] = copia.splice(i, 1);
      copia.splice(a, 0, foto);
      return copia;
    });
  }

  function pedirCambio(i: number) {
    posicionRef.current = i;
    cambiarRef.current?.click();
  }

  async function agregar(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    onError(null);
    const archivos = Array.from(lista).slice(0, max - fotos.length);
    if (archivos.length < lista.length)
      onError(`Aquí caben ${max} fotos: se subieron solo ${archivos.length}.`);
    // Una por una: subirlas todas a la vez satura la conexión del hotel.
    for (const archivo of archivos) {
      contar(1);
      try {
        const url = await subirFoto(archivo);
        onChange((f) => (f.length < max ? [...f, url] : f));
      } catch (e) {
        onError(e instanceof Error ? e.message : "No se pudo subir la foto.");
      } finally {
        contar(-1);
      }
    }
    if (agregarRef.current) agregarRef.current.value = "";
  }

  async function cambiar(lista: FileList | null) {
    const archivo = lista?.[0];
    if (!archivo) return;
    const i = posicionRef.current;
    onError(null);
    contar(1);
    try {
      const url = await subirFoto(archivo);
      onChange((f) => f.map((foto, j) => (j === i ? url : foto)));
    } catch (e) {
      onError(e instanceof Error ? e.message : "No se pudo subir la foto.");
    } finally {
      contar(-1);
    }
    if (cambiarRef.current) cambiarRef.current.value = "";
  }

  return (
    <>
      <ul
        className={
          unaSola
            ? "mt-3 grid max-w-sm"
            : `mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 ${amplio ? "lg:grid-cols-4" : ""}`
        }
      >
        {fotos.map((src, i) => (
          <li key={src} className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="relative aspect-[4/3] bg-muted">
              <Image
                src={src}
                alt={`${nombre}, foto ${i + 1}`}
                fill
                sizes="(max-width: 640px) 50vw, 280px"
                className="object-cover"
              />
              {conPortada && i === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                  Portada
                </span>
              )}
              {!conPortada && !unaSola && (
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
                  {i + 1}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between px-1 py-0.5">
              <div className="flex">
                {!unaSola && (
                  <>
                    <BotonIcono
                      etiqueta="Mover a la izquierda"
                      disabled={i === 0}
                      onClick={() => mover(i, i - 1)}
                    >
                      <ArrowLeft className="size-4" />
                    </BotonIcono>
                    <BotonIcono
                      etiqueta="Mover a la derecha"
                      disabled={i === fotos.length - 1}
                      onClick={() => mover(i, i + 1)}
                    >
                      <ArrowRight className="size-4" />
                    </BotonIcono>
                  </>
                )}
                {conPortada && (
                  <BotonIcono
                    etiqueta="Poner de portada"
                    disabled={i === 0}
                    onClick={() => mover(i, 0)}
                  >
                    <Star className="size-4" />
                  </BotonIcono>
                )}
                {unaSola ? (
                  <button
                    type="button"
                    disabled={subiendo > 0}
                    onClick={() => pedirCambio(i)}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                  >
                    <RefreshCw className="size-4" aria-hidden /> Cambiar foto
                  </button>
                ) : (
                  <BotonIcono
                    etiqueta="Cambiar por otra foto"
                    disabled={subiendo > 0}
                    onClick={() => pedirCambio(i)}
                  >
                    <RefreshCw className="size-4" />
                  </BotonIcono>
                )}
              </div>
              {fotos.length > min && (
                <BotonIcono
                  etiqueta="Quitar foto"
                  disabled={false}
                  onClick={() => {
                    onError(null);
                    onChange((f) => f.filter((_, j) => j !== i));
                  }}
                  peligro
                >
                  <Trash2 className="size-4" />
                </BotonIcono>
              )}
            </div>
          </li>
        ))}
        {subiendo > 0 && (
          <li className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            Subiendo {subiendo > 1 ? `${subiendo} fotos` : "foto"}…
          </li>
        )}
        {fotos.length + subiendo < max && (
          <li>
            <button
              type="button"
              onClick={() => agregarRef.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-brand hover:text-foreground"
            >
              <ImagePlus className="size-5" />
              Agregar fotos
            </button>
          </li>
        )}
      </ul>
      <input
        ref={agregarRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => agregar(e.target.files)}
      />
      <input
        ref={cambiarRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => cambiar(e.target.files)}
      />
    </>
  );
}

export function BotonIcono({
  etiqueta,
  disabled,
  onClick,
  peligro = false,
  children,
}: {
  etiqueta: string;
  disabled: boolean;
  onClick: () => void;
  peligro?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-md p-1.5 text-muted-foreground transition-colors disabled:opacity-30 ${
        peligro ? "hover:text-destructive" : "hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
