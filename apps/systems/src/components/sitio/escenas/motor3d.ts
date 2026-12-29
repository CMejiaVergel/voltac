import { abrirPintor, lugar, type Material } from "../motor/pintor3d";
import { girar, PIEZAS, proyeccion, salida, type Pose } from "./motor-camara";
import { construirMotor, type Acabado } from "./motor-piezas";

export type DatosMotor = Record<string, never>;
export interface EstadoMotor {
  /** Tamaño del lienzo en píxeles de la página y cuántos de los suyos van en cada uno. */
  ancho: number;
  alto: number;
  nitidez: number;
  pose: Pose;
  /** 0 armado, 1 abierto. */
  abre: number;
  /** Lo que ha girado el eje, en radianes. */
  giro: number;
  /** De 0 a 1: el rodamiento que se salió de su rango. */
  alerta: number;
}

const ACABADOS: Record<Acabado, Material> = {
  pintura: [0.03, 0.27, 0.29, 0.34, 0, 0],
  oscuro: [0.03, 0.05, 0.055, 0.7, 0, 0],
  acero: [0.72, 0.74, 0.76, 0.24, 1, 0],
  lamina: [0.42, 0.45, 0.48, 0.44, 1, 1],
  aluminio: [0.84, 0.85, 0.86, 0.36, 1, 0],
  cobre: [0.86, 0.36, 0.13, 0.36, 0.9, 2],
  plastico: [0.98, 0.6, 0.012, 0.42, 0, 0],
  ambar: [0.86, 0.87, 0.88, 0.12, 1, 0],
  bronce: [0.88, 0.58, 0.2, 0.3, 1, 0],
};

/** Un motor eléctrico que se abre pieza por pieza. */
export async function abrirMotor(lienzo: OffscreenCanvas): Promise<(e: EstadoMotor) => void> {
  const partes = construirMotor();
  const pintar = await abrirPintor(
    lienzo,
    partes.map((p) => p.malla),
    // El aire es del verde del cartel.
    { bajo: [0.02, 0.085, 0.095], alto: [0.16, 0.36, 0.38], radio: 7.6 },
  );
  return ({ ancho, alto, nitidez, pose, abre, giro, alerta }) => {
    if (!ancho || !pose) return;
    pintar(
      { ancho, alto, nitidez, giro: girar(pose), proyeccion: proyeccion(pose, ancho, alto) },
      partes.map(({ pieza, acabado, sube = 0, gira }, malla) => {
        const s = salida(pieza, abre);
        return {
          malla,
          material: ACABADOS[acabado],
          // La tapa de la caja de bornes se abre hacia quien mira; lo demás corre por el eje.
          lugar: lugar([PIEZAS[pieza].corre * s - pose.eje, 0, sube * s], "x", gira ? giro : 0),
          enciende: pieza === "rodamientoEje" ? [0.9, 0.012, 0.045, alerta] : undefined,
        };
      }),
    );
  };
}
