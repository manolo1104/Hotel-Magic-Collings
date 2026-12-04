import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";
import { Photo } from "@/components/Photo";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd, imageGalleryJsonLd } from "@/lib/seo";
import { Reveal } from "@/components/motion/Reveal";
import { WordsReveal } from "@/components/motion/WordsReveal";
import { ClipReveal } from "@/components/motion/ClipReveal";
import { Gallery, GalleryTile } from "@/components/gallery/Lightbox";
import { getFotosSitio } from "@/lib/sitio/fotos";
import { altDeFoto } from "@/lib/sitio/fotos-def";

export const metadata: Metadata = {
  title: "Galería de fotos",
  description: `Fotos reales del ${site.legalName} en ${site.locality}: fachada, corredor de arcos, habitaciones Junior King y Master Queen, y la Suite. Así se ve el hotel que vas a reservar.`,
  alternates: { canonical: "/galeria" },
};

type From = "bottom" | "left" | "right" | "top";

// ISR: las fotos las cambia Gersay en /admin/sitio (guardar revalida al instante).
export const revalidate = 600;

// Ritmo de anchas POR POSICIÓN, en ciclos de 12 fotos = 4 filas exactas de la
// cuadrícula de 4 columnas (A A | n n n n | A n n | n n A). Con las 24 fotos de
// siempre cierra parejo; si Gersay agrega o quita, solo la última fila puede
// quedar incompleta.
const RITMO: { wide: boolean; from: From }[] = [
  { wide: true, from: "left" },
  { wide: true, from: "right" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: true, from: "left" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: false, from: "bottom" },
  { wide: true, from: "right" },
];

export default async function GaleriaPage() {
  const { galeria } = await getFotosSitio();
  const tiles = galeria.map((src, i) => ({
    src,
    alt: altDeFoto(src),
    ...RITMO[i % RITMO.length],
    // En móvil (2 columnas) solo abre ancha la primera.
    wideMobile: i === 0,
  }));
  const photos = tiles.map((t) => ({ src: t.src, alt: t.alt }));

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-28 pb-20 sm:px-6">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", url: "/" },
          { name: "Galería", url: "/galeria" },
        ])}
      />
      <JsonLd data={imageGalleryJsonLd(photos)} />

      <header className="max-w-2xl">
        <p className="text-sm font-medium text-primary">Galería</p>
        <h1 className="mt-2 font-heading text-4xl font-semibold sm:text-5xl">
          <WordsReveal text="El hotel en fotos" />
        </h1>
        <Reveal delay={0.3} className="mt-4">
          <p className="leading-relaxed text-muted-foreground">
            Fotos reales de {site.name}: la fachada, el corredor de arcos,
            nuestras habitaciones Junior King y Master Queen, y la Suite. Lo que
            ves es lo que te recibe. Toca cualquier foto para verla en grande.
          </p>
        </Reveal>
      </header>

      <Gallery photos={photos}>
        <div className="mt-10 grid grid-flow-dense grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((t, i) => (
            <ClipReveal
              key={t.src}
              from={t.from}
              delay={(i % 4) * 0.06}
              className={`h-44 overflow-hidden rounded-xl sm:h-52 md:h-60 ${
                t.wide ? "md:col-span-2" : ""
              } ${t.wideMobile ? "col-span-2" : ""}`}
            >
              <GalleryTile index={i} className="group">
                <Photo
                  src={t.src}
                  alt={t.alt}
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105"
                />
              </GalleryTile>
            </ClipReveal>
          ))}
        </div>
      </Gallery>

      {/* Cierre honesto + CTA */}
      <Reveal className="mt-14 rounded-2xl border border-border bg-secondary/50 p-8 text-center sm:p-10">
        <h2 className="font-heading text-2xl font-semibold">
          ¿Te gustó lo que viste?
        </h2>
        <p className="mx-auto mt-2 max-w-xl leading-relaxed text-muted-foreground">
          Revisa la disponibilidad de tus fechas y reserva directo, sin
          comisiones. Reembolso del 100% si cancelas con 7 días o más.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <Button className="h-11 px-6" render={<Link href="/buscar" />}>
            Buscar disponibilidad
          </Button>
          <Button
            variant="secondary"
            className="h-11 px-6"
            render={<Link href="/habitaciones" />}
          >
            Ver habitaciones y tarifas
          </Button>
        </div>
      </Reveal>
    </div>
  );
}
