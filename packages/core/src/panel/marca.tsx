"use client";

import * as React from "react";
import type { Vertical } from "@voltac/core/vertical";

/** De qué marca es el panel que se está viendo: cambia los tipos de proyecto y lo que se pregunta de un lead. */
const Contexto = React.createContext<Vertical>("systems");
export const MarcaDelPanel = Contexto.Provider;
export const useMarca = () => React.useContext(Contexto);
