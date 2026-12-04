"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditorFotos } from "@/components/admin/EditorFotos";
import { LUGARES, type FotosSitio, type LugarFotos } from "@/lib/sitio/fotos-def";

export function SitioFotosClient({ fotos }: { fotos: FotosSitio }) {
  return (
    <div className="grid gap-6">
      {LUGARES.map((lugar) => (
        <TarjetaLugar key={lugar.clave} lugar={lugar} guardadas={fotos[lugar.clave]} />
      ))}
    </div>
  );
}

function TarjetaLugar({ lugar, guardadas }: { lugar: LugarFotos; guardadas: string[] }) {
  const router = useRouter();
  const [fotos, setFotos] = useState(guardadas);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const hayCambios = JSON.stringify(fotos) !== JSON.stringify(guardadas);

  async function guardar() {
    setError(null);
    setGuardando(true);
    const res = await fetch("/api/admin/sitio/fotos", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lugar: lugar.clave, fotos }),
    });
    const data = await res.json().catch(() => ({}));
    setGuardando(false);
    if (!res.ok || !data.ok) {
      setError(data.error ?? "No se pudo guardar.");
      return;
    }
    setGuardado(true);
    router.refresh();
  }

  return (
    <article className="k-card p-4 sm:p-5">
      <h2 className="k-section-title text-[1.05rem]">{lugar.titulo}</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{lugar.ayuda}</p>
      <EditorFotos
        fotos={fotos}
        onChange={(cambio) => {
          setGuardado(false);
          setFotos(cambio);
        }}
        min={lugar.min}
        max={lugar.max}
        nombre={lugar.titulo}
        amplio
        onError={setError}
        onSubiendo={setSubiendo}
      />
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        {error && <p className="mr-auto text-sm text-destructive">{error}</p>}
        {guardado && !error && !hayCambios && (
          <p className="mr-auto flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <Check className="size-4" /> Guardado. El sitio ya muestra los cambios.
          </p>
        )}
        {hayCambios && (
          <Button
            type="button"
            variant="ghost"
            disabled={guardando}
            onClick={() => {
              setError(null);
              setFotos(guardadas);
            }}
          >
            Deshacer
          </Button>
        )}
        <Button
          type="button"
          onClick={guardar}
          disabled={!hayCambios || guardando || subiendo}
          className="gap-2"
        >
          {guardando && <Loader2 className="size-4 animate-spin" />}
          Guardar cambios
        </Button>
      </div>
    </article>
  );
}
