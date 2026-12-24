import { FAQ, GLOSSARY, PROCESS_STEPS } from "@/content/services";

/** De la conversación al resultado: cada paso se escribe más ancho que el anterior. */
export function Proceso() {
  return (
    <section className="proceso" data-luego="">
      <h2>De la conversación al resultado.</h2>
      <ol>
        {PROCESS_STEPS.map((p, i) => (
          <li key={p.number} style={{ "--paso": i } as React.CSSProperties}>
            <h3>{p.title}</h3>
            <p>{p.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Glosario() {
  return (
    <section className="glosario" data-luego="">
      <div className="glosario__intro">
        <h2>Glosario rápido.</h2>
        <p>
          Los términos que va a escuchar en cualquier conversación de tecnología, explicados como se
          los explicaríamos a un cliente.
        </p>
      </div>
      <dl>
        {GLOSSARY.map((g) => (
          <div key={g.term}>
            <dt>{g.term}</dt>
            <dd>{g.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Preguntas() {
  return (
    <section className="preguntas" data-luego="">
      <h2>Preguntas frecuentes.</h2>
      <div>
        {FAQ.map((p) => (
          <details key={p.q} className="abrible">
            <summary>
              <h3>{p.q}</h3>
            </summary>
            <p>{p.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
