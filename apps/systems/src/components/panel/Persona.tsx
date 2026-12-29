/**
 * Una persona recortada, de las mismas del sitio. Acompaña, no informa: por eso va sin
 * texto alternativo. Es de un banco de fotos; no es alguien del equipo.
 */
export function Persona({ nombre, ancho, alto }: { nombre: "tableta" | "carpeta"; ancho: number; alto: number }) {
  return (
    <picture className="pnl-persona">
      <source srcSet={`/sitio/personas/${nombre}-700.avif`} type="image/avif" />
      <img src={`/sitio/personas/${nombre}-700.webp`} alt="" width={ancho} height={alto} />
    </picture>
  );
}
