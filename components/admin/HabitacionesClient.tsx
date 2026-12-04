"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Split, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BotonIcono, EditorFotos } from "@/components/admin/EditorFotos";
import {
  agruparCamas,
  camasCorto,
  desagruparCamas,
  TIPOS_CAMA,
  type GrupoCamas,
  type TipoCama,
} from "@/lib/camas";

/** Una habitación tal como la edita el panel. */
export interface HabitacionPanel {
  /** null = habitación nueva, todavía sin guardar. */
  id: string | null;
  nombre: string;
  descripcion: string;
  amenidades: string[];
  /** Cuántos cuartos iguales se venden con esta ficha (1 = independiente). */
  cuartos: number;
  fotos: string[];
  camas: string[]; // una entrada por cama: ["king", "litera", "litera"]
  precios: number[]; // posición 0 = 1 persona
}

// Mismos topes que lib/booking/habitaciones.ts (no se importa: ese archivo usa
// la base y no puede viajar al navegador). El servidor vuelve a validarlos.
const MAX_FOTOS = 12;
const MAX_PERSONAS = 10;
const MAX_POR_TIPO = 6;
const DESCRIPCION_MAX = 600;
const TIPOS = Object.keys(TIPOS_CAMA) as TipoCama[];
function mxn(n: number): string {
  return `$${Math.round(n).toLocaleString("es-MX")}`;
}

/** Igual que el servidor: un solo espacio entre palabras y sin espacios en las orillas. */
function limpiar(texto: string): string {
  return texto.replace(/\s+/g, " ").trim();
}

/** "1,140" o "$1140" → 1140. Vacío → 0 (el servidor lo rechaza con su mensaje). */
function aNumero(texto: string): number {
  return Number(texto.replace(/[^\d]/g, "")) || 0;
}

/** Con qué arranca una habitación nueva: lo que incluyen todas las del hotel. */
const AMENIDADES_BASE = [
  "Aire acondicionado",
  "WiFi satelital de alta velocidad",
  "TV con IPTV (300+ canales y 10,000 títulos)",
  "Agua caliente",
  "Baño privado",
  "Estacionamiento",
];

const NUEVA: HabitacionPanel = {
  id: null,
  nombre: "",
  descripcion: "",
  amenidades: AMENIDADES_BASE,
  cuartos: 1,
  fotos: [],
  camas: ["king"],
  precios: [0, 0],
};

export function HabitacionesClient({ habitaciones }: { habitaciones: HabitacionPanel[] }) {
  const [agregando, setAgregando] = useState(false);
  return (
    <div className="grid gap-6">
      {habitaciones.length === 0 && !agregando && (
        <p className="k-empty">No hay habitaciones a la venta en este momento.</p>
      )}
      {habitaciones.map((h) => (
        <TarjetaHabitacion key={h.id} h={h} />
      ))}
      {agregando ? (
        <TarjetaHabitacion h={NUEVA} onCerrar={() => setAgregando(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAgregando(true)}
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-6 text-sm font-medium text-muted-foreground transition-colors hover:border-brand hover:text-foreground"
        >
          <Plus className="size-4" /> Agregar una habitación
        </button>
      )}
    </div>
  );
}

function TarjetaHabitacion({ h, onCerrar }: { h: HabitacionPanel; onCerrar?: () => void }) {
  const router = useRouter();
  const nueva = h.id === null;
  const uid = h.id ?? "nueva";
  const [nombre, setNombre] = useState(h.nombre);
  const [amenidades, setAmenidades] = useState(h.amenidades.join("\n"));
  const [confirmando, setConfirmando] = useState<"eliminar" | "separar" | null>(null);
  const [precios, setPrecios] = useState(h.precios.map((p) => (p > 0 ? String(p) : "")));
  const [fotos, setFotos] = useState(h.fotos);
  const [camas, setCamas] = useState<GrupoCamas[]>(() => agruparCamas(h.camas));
  const [descripcion, setDescripcion] = useState(h.descripcion);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);

  const numeros = precios.map(aNumero);
  const listaCamas = desagruparCamas(camas);
  const listaAmenidades = amenidades.split("\n").map(limpiar).filter(Boolean);
  const hayCambios =
    nueva ||
    limpiar(nombre) !== h.nombre ||
    JSON.stringify(listaAmenidades) !== JSON.stringify(h.amenidades) ||
    JSON.stringify(numeros) !== JSON.stringify(h.precios) ||
    JSON.stringify(fotos) !== JSON.stringify(h.fotos) ||
    JSON.stringify(listaCamas) !== JSON.stringify(h.camas) ||
    limpiar(descripcion) !== h.descripcion;
  // Cada tipo de cama va en una sola fila: «Agregar» ofrece uno que no esté.
  const tipoLibre = TIPOS.find((t) => !camas.some((c) => c.tipo === t));
  const desde = Math.min(...numeros.filter((n) => n > 0));

  function tocar() {
    setError(null);
    setGuardado(false);
    setConfirmando(null);
  }

  function cambiarPersonas(n: number) {
    tocar();
    // Al agregar personas, la fila nueva arranca con el precio de la última
    // para que no quede vacía.
    setPrecios((p) =>
      n > p.length ? [...p, ...Array(n - p.length).fill(p[p.length - 1] ?? "")] : p.slice(0, n),
    );
  }

  function cambiarPrecio(i: number, valor: string) {
    tocar();
    setPrecios((p) => p.map((v, j) => (j === i ? valor : v)));
  }

  function cambiarCama(i: number, cambio: Partial<GrupoCamas>) {
    tocar();
    setCamas((c) => c.map((g, j) => (j === i ? { ...g, ...cambio } : g)));
  }

  function agregarCama() {
    if (!tipoLibre) return;
    tocar();
    setCamas((c) => [...c, { tipo: tipoLibre, cantidad: 1 }]);
  }

  function quitarCama(i: number) {
    tocar();
    setCamas((c) => c.filter((_, j) => j !== i));
  }

  function deshacer() {
    tocar();
    setNombre(h.nombre);
    setAmenidades(h.amenidades.join("\n"));
    setPrecios(h.precios.map(String));
    setFotos(h.fotos);
    setCamas(agruparCamas(h.camas));
    setDescripcion(h.descripcion);
  }

  async function guardar() {
    tocar();
    setGuardando(true);
    const res = await fetch(nueva ? "/api/admin/habitaciones" : `/api/admin/habitaciones/${h.id}`, {
      method: nueva ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre,
        precios: numeros,
        fotos,
        camas: listaCamas,
        descripcion,
        amenidades: listaAmenidades,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setGuardando(false);
    if (!res.ok || !data.ok) {
      setError(data.error ?? "No se pudo guardar.");
      return;
    }
    router.refresh();
    if (nueva) onCerrar?.();
    else setGuardado(true);
  }

  /** Eliminar o separar: las dos piden confirmación en la misma tarjeta. */
  async function ejecutar(accion: "eliminar" | "separar") {
    setError(null);
    setGuardando(true);
    const res = await fetch(
      accion === "eliminar"
        ? `/api/admin/habitaciones/${h.id}`
        : `/api/admin/habitaciones/${h.id}/separar`,
      { method: accion === "eliminar" ? "DELETE" : "POST" },
    );
    const data = await res.json().catch(() => ({}));
    setGuardando(false);
    setConfirmando(null);
    if (!res.ok || !data.ok) {
      setError(data.error ?? "No se pudo hacer el cambio.");
      return;
    }
    router.refresh();
  }

  return (
    <article className="k-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="grid min-w-0 flex-1 gap-1.5 sm:max-w-md">
          <Label htmlFor={`nombre-${uid}`}>
            {nueva ? "Nombre de la habitación nueva" : "Nombre de la habitación"}
          </Label>
          <Input
            id={`nombre-${uid}`}
            value={nombre}
            maxLength={60}
            placeholder="Ej. Habitación Jardín"
            onChange={(e) => {
              tocar();
              setNombre(e.target.value);
            }}
            className="font-medium"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {Number.isFinite(desde) ? `Desde ${mxn(desde)} · ` : ""}hasta {precios.length}{" "}
          {precios.length === 1 ? "persona" : "personas"}
        </p>
      </div>

      {h.cuartos > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm">
          <p className="min-w-0 flex-1">
            Esta ficha vende <strong>{h.cuartos} cuartos iguales</strong>: comparten nombre,
            fotos y precios. Sepáralos para que cada cuarto tenga los suyos.
          </p>
          {confirmando === "separar" ? (
            <span className="flex items-center gap-2">
              <Button type="button" size="sm" onClick={() => ejecutar("separar")} disabled={guardando}>
                Sí, separar en {h.cuartos}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmando(null)}>
                No
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={hayCambios || guardando}
              title={hayCambios ? "Guarda o deshaz tus cambios primero" : undefined}
              onClick={() => setConfirmando("separar")}
            >
              <Split className="size-4" /> Separar en {h.cuartos} habitaciones
            </Button>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* ── Fotos ──────────────────────────────────────────── */}
        <section>
          <h3 className="text-sm font-medium">Fotos</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            La primera es la portada en el sitio. Ordénalas con las flechas.
          </p>
          <EditorFotos
            fotos={fotos}
            onChange={(cambio) => {
              setGuardado(false);
              setFotos(cambio);
            }}
            max={MAX_FOTOS}
            nombre={nombre || "Habitación"}
            conPortada
            onError={setError}
            onSubiendo={setSubiendo}
          />
        </section>

        <div className="grid content-start gap-6">
          {/* ── Precios ────────────────────────────────────────── */}
          <section>
            <h3 className="text-sm font-medium">Precio por noche</h3>
            <div className="mt-3 grid gap-1.5">
              <Label htmlFor={`personas-${uid}`}>Máximo de personas</Label>
              <select
                id={`personas-${uid}`}
                value={precios.length}
                onChange={(e) => cambiarPersonas(Number(e.target.value))}
                className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
              >
                {Array.from({ length: MAX_PERSONAS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "persona" : "personas"}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 grid gap-2">
              {precios.map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Label htmlFor={`precio-${uid}-${i}`} className="w-24 shrink-0 font-normal">
                    {i === 0 ? "1 persona" : `${i + 1} personas`}
                  </Label>
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id={`precio-${uid}-${i}`}
                      inputMode="numeric"
                      value={p}
                      onChange={(e) => cambiarPrecio(i, e.target.value)}
                      className="pl-6 tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Si cobras lo mismo sin importar cuántos sean, pon el mismo precio en todas las
              filas. Las temporadas suben o bajan estos precios en ciertas fechas. Las reservas
              ya hechas no cambian.
            </p>
          </section>

          {/* ── Camas ──────────────────────────────────────────── */}
          <section>
            <h3 className="text-sm font-medium">Camas</h3>
            <div className="mt-3 grid gap-2">
              {camas.map((c, i) => (
                // Por posición, no por tipo: cambiar el tipo no debe rehacer la fila.
                <div key={i} className="flex items-center gap-2">
                  <select
                    aria-label="Cuántas camas"
                    value={c.cantidad}
                    onChange={(e) => cambiarCama(i, { cantidad: Number(e.target.value) })}
                    className="h-9 w-16 shrink-0 rounded-lg border border-input bg-transparent px-2 text-sm tabular-nums"
                  >
                    {Array.from({ length: MAX_POR_TIPO }, (_, n) => n + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Tipo de cama"
                    value={c.tipo}
                    onChange={(e) => cambiarCama(i, { tipo: e.target.value as TipoCama })}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-3 text-sm"
                  >
                    {TIPOS.map((t) => (
                      <option
                        key={t}
                        value={t}
                        disabled={t !== c.tipo && camas.some((otra) => otra.tipo === t)}
                      >
                        {TIPOS_CAMA[t].opcion}
                      </option>
                    ))}
                  </select>
                  <BotonIcono
                    etiqueta="Quitar estas camas"
                    disabled={camas.length === 1}
                    onClick={() => quitarCama(i)}
                    peligro
                  >
                    <Trash2 className="size-4" />
                  </BotonIcono>
                </div>
              ))}
            </div>
            {tipoLibre && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={agregarCama}
                className="mt-2 gap-1.5"
              >
                <Plus className="size-4" /> Agregar otro tipo de cama
              </Button>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              En el sitio se lee: «{camasCorto(listaCamas)}». Si cambias las camas, revisa
              que la descripción diga lo mismo.
            </p>
          </section>
        </div>
      </div>

      {/* ── Descripción ──────────────────────────────────────── */}
      <section className="mt-6 grid gap-1.5">
        <Label htmlFor={`descripcion-${uid}`}>Descripción</Label>
        <textarea
          id={`descripcion-${uid}`}
          rows={3}
          maxLength={DESCRIPCION_MAX}
          value={descripcion}
          onChange={(e) => {
            tocar();
            setDescripcion(e.target.value);
          }}
          className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-relaxed"
        />
        <p className="text-xs text-muted-foreground">
          Es el texto que sale bajo el nombre de la habitación en el sitio.
        </p>
      </section>

      {/* ── Qué incluye ──────────────────────────────────────── */}
      <section className="mt-5 grid gap-1.5">
        <Label htmlFor={`amenidades-${uid}`}>Qué incluye</Label>
        <textarea
          id={`amenidades-${uid}`}
          rows={Math.min(8, Math.max(4, listaAmenidades.length + 1))}
          value={amenidades}
          onChange={(e) => {
            tocar();
            setAmenidades(e.target.value);
          }}
          className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-relaxed"
        />
        <p className="text-xs text-muted-foreground">
          Un renglón por cada cosa (aire acondicionado, WiFi…). En el inicio salen las
          tres primeras.
        </p>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        {!nueva &&
          (confirmando === "eliminar" ? (
            <span className="mr-auto flex flex-wrap items-center gap-2 text-sm">
              ¿Eliminar «{h.nombre}» del sitio?
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => ejecutar("eliminar")}
                disabled={guardando}
              >
                Sí, eliminar
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmando(null)}>
                No
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto gap-1.5 text-muted-foreground hover:text-destructive"
              onClick={() => {
                setError(null);
                setConfirmando("eliminar");
              }}
              disabled={guardando}
            >
              <Trash2 className="size-4" /> Eliminar habitación
            </Button>
          ))}
        {error && <p className="w-full text-sm text-destructive sm:w-auto">{error}</p>}
        {guardado && !error && (
          <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <Check className="size-4" /> Guardado. El sitio ya muestra los cambios.
          </p>
        )}
        {nueva ? (
          <Button type="button" variant="ghost" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
        ) : (
          hayCambios && (
            <Button type="button" variant="ghost" onClick={deshacer} disabled={guardando}>
              Deshacer
            </Button>
          )
        )}
        <Button
          type="button"
          onClick={guardar}
          disabled={!hayCambios || guardando || subiendo}
          className="gap-2"
        >
          {guardando && <Loader2 className="size-4 animate-spin" />}
          {nueva ? "Agregar habitación" : "Guardar cambios"}
        </Button>
      </div>
    </article>
  );
}
