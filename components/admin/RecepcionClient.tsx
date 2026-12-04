"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DoorClosed, DoorOpen, Loader2, SprayCan, Undo2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstanciaPanel, RecepcionData } from "@/lib/operacion/recepcion";

function mxn(n: number): string {
  return `$${Math.round(n).toLocaleString("es-MX")}`;
}

/** "2026-12-04" → "vie 4 dic". */
function fechaCorta(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function RecepcionClient({ data }: { data: RecepcionData }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Tras un check-out: qué cuartos faltan por limpiar (null = sin aviso).
  const [porLimpiar, setPorLimpiar] = useState<string[] | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  async function accion(id: string, cual: "checkin" | "checkout" | "deshacer") {
    setError(null);
    setPorLimpiar(null);
    setConfirmando(null);
    setOcupado(id);
    const res = await fetch(`/api/admin/reservas/${id}/estancia`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: cual }),
    });
    const d = await res.json().catch(() => ({}));
    setOcupado(null);
    if (!res.ok || !d.ok) {
      setError(d.error ?? "No se pudo hacer el cambio.");
      return;
    }
    if (cual === "checkout") setPorLimpiar(d.porLimpiar ?? []);
    router.refresh();
  }

  const salenHoy = data.hospedados.filter((e) => e.checkout <= data.hoy);

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-3 gap-3">
        <Kpi etiqueta="Por llegar" valor={data.llegadas.length} />
        <Kpi etiqueta="Hospedados" valor={data.hospedados.length} />
        <Kpi etiqueta="Salen hoy" valor={salenHoy.length} />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {porLimpiar && (
        <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-medium">
            <SprayCan className="size-4" aria-hidden /> Check-out hecho.{" "}
            {porLimpiar.length === 0
              ? "No hay limpiezas pendientes."
              : porLimpiar.length === 1
                ? "Falta limpiar 1 habitación:"
                : `Faltan por limpiar ${porLimpiar.length} habitaciones:`}
          </p>
          {porLimpiar.length > 0 && (
            <>
              <ul className="mt-1.5 list-disc pl-6">
                {porLimpiar.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <Link href="/admin/limpieza" className="mt-2 inline-block font-medium underline underline-offset-4">
                Ir a Limpieza
              </Link>
            </>
          )}
        </div>
      )}

      <section className="k-card p-4 sm:p-5">
        <h2 className="k-section-title text-[1.05rem]">Llegadas</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Reservas que llegan hoy (o que ya debían llegar) y todavía no entran.
        </p>
        {data.llegadas.length === 0 ? (
          <p className="k-empty mt-4">Nadie por llegar hoy.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {data.llegadas.map((e) => (
              <Fila key={e.id} e={e} hoy={data.hoy}>
                <Button
                  type="button"
                  className="gap-2"
                  disabled={ocupado !== null}
                  onClick={() => accion(e.id, "checkin")}
                >
                  {ocupado === e.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <DoorOpen className="size-4" aria-hidden />
                  )}
                  Hacer check-in
                </Button>
              </Fila>
            ))}
          </ul>
        )}
      </section>

      <section className="k-card p-4 sm:p-5">
        <h2 className="k-section-title text-[1.05rem]">Hospedados</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Huéspedes que ya entraron. Al hacer check-out la habitación pasa a Limpieza.
        </p>
        {data.hospedados.length === 0 ? (
          <p className="k-empty mt-4">No hay huéspedes en el hotel.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {data.hospedados.map((e) => (
              <Fila key={e.id} e={e} hoy={data.hoy} dentro>
                {confirmando === e.id ? (
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    {e.checkout > data.hoy ? "Sale antes de su fecha. ¿Seguro?" : "¿Hacer check-out?"}
                    <Button type="button" size="sm" disabled={ocupado !== null} onClick={() => accion(e.id, "checkout")}>
                      Sí, check-out
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmando(null)}>
                      No
                    </Button>
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Deshacer el check-in (se marcó por error)"
                      aria-label="Deshacer el check-in"
                      disabled={ocupado !== null}
                      onClick={() => accion(e.id, "deshacer")}
                      className="rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                    >
                      <Undo2 className="size-4" />
                    </button>
                    <Button
                      type="button"
                      variant={e.checkout <= data.hoy ? "default" : "outline"}
                      className="gap-2"
                      disabled={ocupado !== null}
                      onClick={() => setConfirmando(e.id)}
                    >
                      {ocupado === e.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <DoorClosed className="size-4" aria-hidden />
                      )}
                      Hacer check-out
                    </Button>
                  </span>
                )}
              </Fila>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Kpi({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div className="k-card px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{etiqueta}</p>
      <p className="mt-0.5 font-heading text-2xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}

function Fila({
  e,
  hoy,
  dentro = false,
  children,
}: {
  e: EstanciaPanel;
  hoy: string;
  dentro?: boolean;
  children: React.ReactNode;
}) {
  const saldo = e.total - e.pagado;
  const aviso = dentro
    ? e.checkout < hoy
      ? { t: "Salida atrasada", c: "bg-red-100 text-red-800" }
      : e.checkout === hoy
        ? { t: "Sale hoy", c: "bg-amber-100 text-amber-900" }
        : null
    : e.checkin < hoy
      ? { t: "Llegada atrasada", c: "bg-amber-100 text-amber-900" }
      : { t: "Llega hoy", c: "bg-emerald-100 text-emerald-900" };
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-lg border border-border px-3 py-3 sm:px-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {e.nombre}
          {aviso && <span className={`k-badge ${aviso.c}`}>{aviso.t}</span>}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {e.habitacion} · {e.cuarto}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          <span>
            {fechaCorta(e.checkin)} → {fechaCorta(e.checkout)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" aria-hidden /> {e.huespedes}
          </span>
          <span>{e.whatsapp}</span>
        </p>
        {saldo > 0 && (
          <p className="mt-1 text-sm font-medium text-amber-800">
            Saldo por cobrar: {mxn(saldo)} de {mxn(e.total)}
          </p>
        )}
      </div>
      {children}
    </li>
  );
}
