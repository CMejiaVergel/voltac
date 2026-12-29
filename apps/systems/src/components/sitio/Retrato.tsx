import type { Ref } from "react";
import { juego, type Foto } from "@/content/imagenes";

/** Foto del sitio en AVIF con respaldo WebP, a la medida de cada pantalla. */
export function Retrato({
  foto,
  sizes,
  prioridad = false,
  className,
  alt,
  refImg,
}: {
  foto: Foto;
  sizes: string;
  prioridad?: boolean;
  className?: string;
  alt?: string;
  refImg?: Ref<HTMLImageElement>;
}) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={juego(foto, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={juego(foto, "webp")} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={refImg}
        src={`${foto.base}-${foto.anchos[0]}.webp`}
        width={foto.ancho}
        height={foto.alto}
        alt={alt ?? foto.alt}
        decoding="async"
        loading={prioridad ? "eager" : "lazy"}
        fetchPriority={prioridad ? "high" : "auto"}
      />
    </picture>
  );
}
