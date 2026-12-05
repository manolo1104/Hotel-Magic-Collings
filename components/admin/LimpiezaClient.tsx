"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Check, Download, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CLAVES_TAREAS,
  nombreTarea,
  TAREAS_DE_SALIDA,
  TAREAS_LIMPIEZA,
  type LimpiezaPanel,
  type TareaLimpieza,
} from "@/lib/operacion/limpieza-def";

interface Cuarto {
  id: string;
  numero: string;
  tipo: string;
}

function fechaLarga(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function momento(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function LimpiezaClient({
  hoy,
  cuartos,
  pendientes,
  bitacora,
}: {
  hoy: string;
  cuartos: Cuarto[];
  pendientes: LimpiezaPanel[];
  bitacora: LimpiezaPanel[];
}) {
  const [filtro, setFiltro] = useState("");
  const paraHoy = pendientes.filter((l) => l.fecha <= hoy);
  const despues = pendientes.filter((l) => l.fecha > hoy);
  const historial = filtro ? bitacora.filter((l) => l.roomId === filtro) : bitacora;

  return (
    <div className="grid gap-6">
      <section className="k-card p-4 sm:p-5">
        <h2 className="k-section-title text-[1.05rem]">
          Por limpiar{paraHoy.length > 0 ? ` (${paraHoy.length})` : ""}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Habitaciones que quedaron pendientes por una salida o que agendaste para hoy.
        </p>
        {paraHoy.length === 0 ? (
          <p className="k-empty mt-4">Todo limpio: no hay nada pendiente.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {paraHoy.map((l) => (
              <Pendiente key={l.id} l={l} hoy={hoy} />
            ))}
          </ul>
        )}
      </section>

      <section className="k-card p-4 sm:p-5">
        <h2 className="k-section-title text-[1.05rem]">Programar una limpieza</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Para una habitación que no está ocupada: limpieza a fondo, repaso antes de una llegada,
          etc.
        </p>
        <Programar hoy={hoy} cuartos={cuartos} />
        {despues.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-medium">Agendadas para después</h3>
            <ul className="mt-3 grid gap-3">
              {despues.map((l) => (
                <Pendiente key={l.id} l={l} hoy={hoy} />
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="k-card p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="k-section-title text-[1.05rem]">Bitácora</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Las últimas limpiezas registradas: qué se hizo, quién y cuándo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Ver la bitácora de una habitación"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
            >
              <option value="">Todas las habitaciones</option>
              {cuartos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tipo} · {c.numero}
                </option>
              ))}
            </select>
            {historial.length > 0 && (
              <a
                href={`/api/admin/limpiezas/bitacora${filtro ? `?habitacion=${filtro}` : ""}`}
                download
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-input px-3 text-sm font-medium transition-colors hover:bg-muted"
              >
                <Download className="size-4" aria-hidden /> Descargar (Excel)
              </a>
            )}
          </div>
        </div>
        {historial.length === 0 ? (
          <p className="k-empty mt-4">Todavía no hay limpiezas registradas.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {historial.map((l) => (
              <li key={l.id} className="py-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-medium">
                  <span>
                    {l.habitacion} · {l.cuarto}
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {l.hechaEn ? momento(l.hechaEn) : ""} · {l.personal}
                  </span>
                </p>
                <p className="mt-1 flex flex-wrap gap-1.5">
                  {l.tareas.map((t) => (
                    <span key={t} className="k-badge bg-muted text-foreground/80">
                      {nombreTarea(t)}
                    </span>
                  ))}
                </p>
                {l.notas && <p className="mt-1 text-sm text-muted-foreground">{l.notas}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Una limpieza pendiente: se abre para marcar qué se hizo y quién. */
function Pendiente({ l, hoy }: { l: LimpiezaPanel; hoy: string }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [tareas, setTareas] = useState<TareaLimpieza[]>(TAREAS_DE_SALIDA);
  const [personal, setPersonal] = useState("");
  const [notas, setNotas] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(metodo: "PATCH" | "DELETE") {
    setError(null);
    setOcupado(true);
    const res = await fetch(`/api/admin/limpiezas/${l.id}`, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: metodo === "PATCH" ? JSON.stringify({ tareas, personal, notas }) : undefined,
    });
    const d = await res.json().catch(() => ({}));
    setOcupado(false);
    if (!res.ok || !d.ok) {
      setError(d.error ?? "No se pudo guardar.");
      return;
    }
    router.refresh();
  }

  return (
    <li className="rounded-lg border border-border px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {l.habitacion} · {l.cuarto}
            <span
              className={`k-badge ${l.motivo === "salida" ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900"}`}
            >
              {l.motivo === "salida" ? "Salida de huésped" : "Programada"}
            </span>
            {l.fecha < hoy && <span className="k-badge bg-red-100 text-red-800">Atrasada</span>}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="first-letter:uppercase">{fechaLarga(l.fecha)}</span>
            {l.notas ? ` · ${l.notas}` : ""}
          </p>
        </div>
        {!abierta && (
          <span className="flex items-center gap-1">
            <button
              type="button"
              title="Cancelar esta limpieza"
              aria-label="Cancelar esta limpieza"
              disabled={ocupado}
              onClick={() => enviar("DELETE")}
              className="rounded-md p-2 text-muted-foreground transition-colors hover:text-destructive disabled:opacity-30"
            >
              <Trash2 className="size-4" />
            </button>
            <Button
              type="button"
              className="gap-2"
              disabled={l.fecha > hoy}
              title={l.fecha > hoy ? "Se registra el día que se haga" : undefined}
              onClick={() => setAbierta(true)}
            >
              <Check className="size-4" aria-hidden /> Registrar limpieza
            </Button>
          </span>
        )}
      </div>

      {abierta && (
        <div className="mt-4 grid gap-4 border-t border-border pt-4">
          <fieldset>
            <legend className="text-sm font-medium">¿Qué se hizo?</legend>
            <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {CLAVES_TAREAS.map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--brand)]"
                    checked={tareas.includes(t)}
                    onChange={(e) =>
                      setTareas((v) => (e.target.checked ? [...v, t] : v.filter((x) => x !== t)))
                    }
                  />
                  {TAREAS_LIMPIEZA[t]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`personal-${l.id}`}>¿Quién la hizo?</Label>
              <Input
                id={`personal-${l.id}`}
                value={personal}
                maxLength={60}
                placeholder="Nombre"
                onChange={(e) => setPersonal(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`notas-${l.id}`}>Notas (opcional)</Label>
              <Input
                id={`notas-${l.id}`}
                value={notas}
                maxLength={300}
                placeholder="Ej. falta un foco, se cambió la cortina"
                onChange={(e) => setNotas(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {error && <p className="mr-auto text-sm text-destructive">{error}</p>}
            <Button type="button" variant="ghost" disabled={ocupado} onClick={() => setAbierta(false)}>
              Cancelar
            </Button>
            <Button type="button" className="gap-2" disabled={ocupado} onClick={() => enviar("PATCH")}>
              {ocupado && <Loader2 className="size-4 animate-spin" />}
              Guardar: habitación limpia
            </Button>
          </div>
        </div>
      )}
      {!abierta && error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </li>
  );
}

function Programar({ hoy, cuartos }: { hoy: string; cuartos: Cuarto[] }) {
  const router = useRouter();
  const [roomId, setRoomId] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [notas, setNotas] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function agendar() {
    setError(null);
    setOcupado(true);
    const res = await fetch("/api/admin/limpiezas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, fecha, notas }),
    });
    const d = await res.json().catch(() => ({}));
    setOcupado(false);
    if (!res.ok || !d.ok) {
      setError(d.error ?? "No se pudo agendar.");
      return;
    }
    setRoomId("");
    setNotas("");
    router.refresh();
  }

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-[1.3fr_auto_1.5fr_auto] sm:items-end">
      <div className="grid gap-1.5">
        <Label htmlFor="limpieza-cuarto">Habitación</Label>
        <select
          id="limpieza-cuarto"
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
        >
          <option value="">Elige…</option>
          {cuartos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.tipo} · {c.numero}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="limpieza-fecha">Fecha</Label>
        <Input
          id="limpieza-fecha"
          type="date"
          min={hoy}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="limpieza-nota">Nota (opcional)</Label>
        <Input
          id="limpieza-nota"
          value={notas}
          maxLength={300}
          placeholder="Ej. limpieza a fondo"
          onChange={(e) => setNotas(e.target.value)}
        />
      </div>
      <Button type="button" className="gap-2" disabled={ocupado} onClick={agendar}>
        {ocupado ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" aria-hidden />}
        Agendar
      </Button>
      {error && <p className="text-sm text-destructive sm:col-span-4">{error}</p>}
    </div>
  );
}
