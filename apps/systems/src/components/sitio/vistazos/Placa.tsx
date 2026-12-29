/** Un código cuadrado de mentira: tiene la forma, pero no lleva a ninguna parte. */
const LADO = 21;
const CODIGO = (() => {
  let semilla = 20260;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const esquina = (x: number, y: number) => (x < 8 && y < 8) || (x > LADO - 9 && y < 8) || (x < 8 && y > LADO - 9);
  let trazo = "";
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (!esquina(x, y) && azar() > 0.52) trazo += `M${x} ${y}h1v1h-1z`;
  for (const [x, y] of [[0, 0], [LADO - 7, 0], [0, LADO - 7]]) {
    trazo += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  }
  return trazo;
})();

/** La lámina amarilla que lleva cada herramienta y cada equipo. */
export function Placa({ numero, className = "" }: { numero: string; className?: string }) {
  return (
    <svg className={`placa ${className}`} viewBox="0 0 300 120" role="img" aria-label={`Placa ${numero}`}>
      <path fillRule="evenodd" d="M10 0h280a10 10 0 0 1 10 10v100a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10V10A10 10 0 0 1 10 0ZM15 54a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm270 0a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" />
      <path className="placa__codigo" d={CODIGO} fillRule="evenodd" transform="translate(32 18) scale(4)" />
      <text x="194" y="79" textAnchor="middle" textLength={numero.length > 4 ? 138 : 116} lengthAdjust="spacingAndGlyphs">
        {numero}
      </text>
    </svg>
  );
}
