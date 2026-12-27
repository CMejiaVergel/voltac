"use client";

import * as React from "react";
import { Desliza, miles } from "./comun";
import "./cuenta.css";

const DIAS = 280;
const pesos = (n: number) => `$${miles(Math.round(n))}`;
/** «$ 12,4 millones»: a esta altura los pesos sueltos no dicen nada. */
const grande = (n: number) => (n >= 1e6 ? `$${miles(n / 1e6, n < 1e7 ? 1 : 0)} ${Math.round(n / 1e5) === 10 ? "millón" : "millones"}` : pesos(n));

/** Lo que cuesta en un año no saber dónde están las herramientas, con los números de cada quien. */
export default function CuentaHerramientas() {
  const [v, setV] = React.useState({ cuantas: 200, vale: 350_000, pierde: 6, buscan: 8, minutos: 10, hora: 12_000 });
  const pon = (clave: keyof typeof v) => (n: number) => setV({ ...v, [clave]: n });
  const repone = (v.cuantas * v.vale * v.pierde) / 100;
  const busca = ((v.buscan * v.minutos) / 60) * v.hora * DIAS;
  const total = repone + busca;

  return (
    <div className="pieza cuenta">
      <div className="pieza__escena cuenta__numeros">
        <fieldset>
          <legend>Lo que repone</legend>
          <Desliza rotulo="Herramientas que tiene" valor={v.cuantas} dice={miles(v.cuantas)} min={20} max={2000} paso={20} cambiar={pon("cuantas")} />
          <Desliza rotulo="Lo que vale una, en promedio" valor={v.vale} dice={pesos(v.vale)} min={20_000} max={3_000_000} paso={10_000} cambiar={pon("vale")} />
          <Desliza rotulo="Las que se pierden en el año" valor={v.pierde} dice={`${v.pierde} %`} min={0} max={30} cambiar={pon("pierde")} />
        </fieldset>
        <fieldset>
          <legend>El tiempo que se va buscando</legend>
          <Desliza rotulo="Personas que buscan" valor={v.buscan} dice={miles(v.buscan)} min={1} max={100} cambiar={pon("buscan")} />
          <Desliza rotulo="Minutos al día, cada una" valor={v.minutos} dice={miles(v.minutos)} min={0} max={60} cambiar={pon("minutos")} />
          <Desliza rotulo="Lo que cuesta una hora de trabajo" valor={v.hora} dice={pesos(v.hora)} min={8_000} max={60_000} paso={1_000} cambiar={pon("hora")} />
        </fieldset>
      </div>
      <div className="pieza__dice cuenta__sale">
        <p>En un año se le van</p>
        <p className="cuenta__total" aria-live="polite">
          {grande(total)}
        </p>
        <div className="cuenta__parte" aria-hidden="true">
          <i style={{ flexGrow: repone || 0.0001 }} />
          <i style={{ flexGrow: busca || 0.0001 }} />
        </div>
        <dl>
          <div>
            <dt>Reponiendo</dt>
            <dd>{grande(repone)}</dd>
          </div>
          <div>
            <dt>Buscando</dt>
            <dd>{grande(busca)}</dd>
          </div>
        </dl>
        <p className="cuenta__nota">Empieza con números de ejemplo: ponga los suyos. Cuenta {DIAS} días de trabajo al año.</p>
      </div>
    </div>
  );
}
