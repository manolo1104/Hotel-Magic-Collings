import { Fragment } from "react";
import { Check } from "lucide-react";
import { GarzaMark } from "@/components/brand/GarzaMark";
import { Photo } from "@/components/Photo";
import { BookingWidget } from "@/components/booking/BookingWidget";
import { getFotosSitio } from "@/lib/sitio/fotos";
import { altDeFoto } from "@/lib/sitio/fotos-def";
import { confianza, site } from "@/lib/site";
import { Parallax } from "@/components/motion/Parallax";
import { RatingBadge } from "@/components/RatingBadge";

// El titular es el elemento LCP: se anima por CSS (no por JS) para que aparezca
// en el primer pintado incluso en móvil lento. El resto del sitio usa motion.
// Lleva "hotel en Axtla" a propósito: es lo que la gente escribe en Google.
const titulo = "Tu hotel en Axtla, a un paso de las cascadas".split(" ");

export async function Hero() {
  const [portada] = (await getFotosSitio()).portada;
  return (
    <section
      id="reservar"
      className="relative isolate flex min-h-[100dvh] items-center overflow-hidden scroll-mt-20"
    >
      {/* Fondo: parallax al scroll + Ken Burns (zoom lento) */}
      <Parallax className="absolute inset-x-0 -top-[12%] -z-10 h-[124%]" speed={110}>
        <div className="kenburns absolute inset-0">
          <Photo
            src={portada}
            alt={altDeFoto(portada)}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
      </Parallax>
      {/* Overlay verde de marca: denso arriba/abajo (legibilidad AA del texto)
          y ligero al centro para dejar ver la fachada real */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand/80 via-brand/50 to-brand/85" />

      <div className="mx-auto w-full max-w-[1400px] px-4 pt-24 pb-16 sm:px-6">
        <div className="max-w-3xl">
          <p
            className="anim-in-fade flex items-center gap-2 text-sm font-medium text-brand-foreground/90"
            style={{ animationDelay: "0.05s" }}
          >
            <GarzaMark className="size-5 text-sand" />
            Descanso honesto en la Huasteca Potosina
          </p>
          <h1 className="mt-4 font-heading text-5xl font-semibold leading-[1.0] text-white sm:text-6xl lg:text-[5.25rem]">
            {titulo.map((w, i) => (
              <Fragment key={i}>
                <span
                  className="anim-in inline-block pb-[0.08em]"
                  style={{ animationDelay: `${0.12 + i * 0.06}s` }}
                >
                  {w}
                </span>
                {i < titulo.length - 1 ? " " : ""}
              </Fragment>
            ))}
          </h1>
          <p
            className="anim-in mt-6 max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl"
            style={{ animationDelay: "0.7s" }}
          >
            Hotel de {site.rooms} habitaciones en el centro de {site.locality}:
            limpio, tranquilo y a precio justo. Reserva directo, sin
            intermediarios.
          </p>
        </div>

        <div className="anim-in mt-10 max-w-4xl" style={{ animationDelay: "0.8s" }}>
          <BookingWidget />
        </div>

        <div
          className="anim-in mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5"
          style={{ animationDelay: "0.92s" }}
        >
          <RatingBadge tone="onDark" />
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/90">
            {confianza.map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <Check className="size-4 text-support" aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
