/** Hilo de dibujo de los modelos que van dentro de los artículos. */
import { abrirCaldera } from "../articulo/interactivos/caldera3d";
import { abrirParque } from "../articulo/interactivos/parque3d";
import { abrirTaller } from "../articulo/interactivos/taller3d";
import { abrirMotor } from "../escenas/motor3d";
import { atender } from "./oficio";

atender({ caldera: abrirCaldera, parque: abrirParque, taller: abrirTaller, motor: abrirMotor });
