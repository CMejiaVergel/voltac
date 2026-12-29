export interface Aviso {
  /** Cambia cuando el aviso vuelve a ser noticia: así reaparece aunque ya se haya visto. */
  clave: string;
  /** La pantalla dueña del aviso: de ahí salen su color y su dibujo. */
  seccion: string;
  titulo: string;
  detalle: string;
  href: string;
  visto: boolean;
}
