"use client";

import "./tipos-caldera.css";

const FILAS = [0, 1, 2, 3];
const BURBUJAS = Array.from({ length: 16 }, (_, i) => ({ x: 64 + ((i * 149) % 470), y: 120 + ((i * 83) % 190), d: (i * 0.37) % 3 }));

/** Las dos clases de caldera: qué va por dentro del tubo y qué lo rodea. */
export default function TiposCaldera() {
  return (
    <div className="tipos">
      <figure>
        <svg viewBox="0 0 600 380" role="img" aria-label="Corte de una caldera pirotubular: los gases calientes van por dentro de cuatro tubos y el agua los rodea">
          <defs>
            <clipPath id="tipos-a">
              <rect x="40" y="40" width="520" height="300" rx="46" />
            </clipPath>
          </defs>
          <g clipPath="url(#tipos-a)">
            <rect className="tipos__vapor" x="40" y="40" width="520" height="70" />
            <rect className="tipos__agua" x="40" y="96" width="520" height="250" />
            {BURBUJAS.map((b, i) => (
              <circle key={i} className="tipos__burbuja" cx={b.x} cy={b.y + 20} r={4 + (i % 3)} style={{ animationDelay: `${-b.d}s` }} />
            ))}
            {FILAS.map((f) => (
              <g key={f}>
                <rect className="tipos__gas" x="30" y={128 + f * 52} width="540" height="30" />
                <path className="tipos__corre" d={`M30 ${143 + f * 52}H570`} style={{ animationDelay: `${-f * 0.4}s` }} />
                <path className="tipos__pared" d={`M30 ${128 + f * 52}H570M30 ${158 + f * 52}H570`} />
              </g>
            ))}
          </g>
          <rect className="tipos__casco" x="40" y="40" width="520" height="300" rx="46" />
          <text x="300" y="80" textAnchor="middle" className="tipos__oscura">
            Vapor
          </text>
          <text x="112" y="121" className="tipos__clara">
            Agua
          </text>
        </svg>
        <figcaption>
          <h4>Pirotubular</h4>
          <p>
            Por dentro del tubo va el <b data-de="gas">gas caliente</b>. Lo rodea el <b data-de="agua">agua</b>.
          </p>
        </figcaption>
      </figure>
      <figure>
        <svg viewBox="0 0 600 380" role="img" aria-label="Corte de una caldera acuotubular: el agua sube por dentro de los tubos y los gases calientes los rodean">
          <defs>
            <clipPath id="tipos-b">
              <rect x="40" y="82" width="520" height="216" />
            </clipPath>
          </defs>
          <rect className="tipos__gas" x="40" y="60" width="520" height="260" />
          <g clipPath="url(#tipos-b)">
            {[0, 1, 2, 3, 4].map((f) => (
              <path key={f} className="tipos__corre" data-suelto="" d={`M20 ${108 + f * 42}H580`} style={{ animationDelay: `${-f * 0.55}s` }} />
            ))}
          </g>
          {[0, 1, 2, 3, 4, 5].map((c) => (
            <g key={c}>
              <rect className="tipos__agua" x={104 + c * 72} y="70" width="32" height="240" />
              <path className="tipos__sube" d={`M${120 + c * 72} 306V78`} style={{ animationDelay: `${-c * 0.3}s` }} />
              <path className="tipos__pared" d={`M${104 + c * 72} 80V300M${136 + c * 72} 80V300`} />
            </g>
          ))}
          <g>
            <rect className="tipos__agua" x="70" y="288" width="460" height="54" rx="27" />
            <rect className="tipos__casco" x="70" y="288" width="460" height="54" rx="27" />
            <rect className="tipos__vapor" x="70" y="24" width="460" height="66" rx="33" />
            <path className="tipos__agua" d="M73 66H527a33 33 0 0 1-30 24H103a33 33 0 0 1-30-24z" />
            <rect className="tipos__casco" x="70" y="24" width="460" height="66" rx="33" />
          </g>
          <text x="300" y="55" textAnchor="middle" className="tipos__oscura">
            Vapor
          </text>
          <text x="300" y="324" textAnchor="middle" className="tipos__clara">
            Agua
          </text>
        </svg>
        <figcaption>
          <h4>Acuotubular</h4>
          <p>
            Por dentro del tubo va el <b data-de="agua">agua</b>. Lo rodea el <b data-de="gas">gas caliente</b>.
          </p>
        </figcaption>
      </figure>
    </div>
  );
}
