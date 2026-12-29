/** Hilo de dibujo del inicio. */
import { abrirPared } from "../escenas/pared";
import { abrirMotor } from "../escenas/motor3d";
import { abrirValvula } from "../vistazos/valvula3d";
import { atender } from "./oficio";
import { abrirFoto } from "./pieza-foto";

atender({ foto: abrirFoto, motor: abrirMotor, pared: abrirPared, valvula: abrirValvula });
