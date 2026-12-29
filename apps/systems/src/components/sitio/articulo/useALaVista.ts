"use client";

import * as React from "react";

/** Si se está viendo. Con `una`, una vez visto se queda en sí. */
export function useALaVista<E extends Element>(margen = "0px", una = false) {
  const aqui = React.useRef<E>(null);
  const [ve, setVe] = React.useState(false);
  React.useEffect(() => {
    if (!aqui.current) return;
    const o = new IntersectionObserver(
      ([e]) => {
        if (una && !e.isIntersecting) return;
        setVe(e.isIntersecting);
        if (una) o.disconnect();
      },
      { rootMargin: margen },
    );
    o.observe(aqui.current);
    return () => o.disconnect();
  }, [margen, una]);
  return [aqui, ve] as const;
}
