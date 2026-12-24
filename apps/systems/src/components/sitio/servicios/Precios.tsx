import { PORTAFOLIO } from "@/content/portafolio";

/** Lo que vale cada cosa, una debajo de otra, para compararlo de un vistazo. */
export function Precios() {
  return (
    <section className="precios" id="precios" data-luego="">
      <div className="precios__intro">
        <h2>Cuánto vale.</h2>
        <p>En pesos colombianos y antes de IVA.</p>
      </div>
      <table>
        <thead className="solo-lector">
          <tr>
            <th scope="col">Solución</th>
            <th scope="col">Precio</th>
            <th scope="col">Qué cubre</th>
          </tr>
        </thead>
        <tbody>
          {PORTAFOLIO.map(({ clave, servicio: s }) => (
            <tr key={clave} className={`tono--${clave}`}>
              <th scope="row">
                <a href={`#${s.slug}`}>{s.title}</a>
              </th>
              <td className="precios__valor">{s.price}</td>
              <td>{s.priceDetail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
