import "./marca-q.css";

/** El logo de Quantycs con el nombre del módulo. Toma la tinta de lo que lo rodea. */
export function MarcaQuantycs({ modulo, className = "" }: { modulo?: string; className?: string }) {
  return (
    <span className={`marca-q ${className}`}>
      <span className="marca-q__logo" role="img" aria-label="Quantycs" />
      {modulo && <span className="marca-q__modulo"> {modulo}</span>}
    </span>
  );
}
