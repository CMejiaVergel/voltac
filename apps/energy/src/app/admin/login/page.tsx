"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { login } from "./actions";

export default function AdminLoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [pideCodigo, setPideCodigo] = React.useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await login(undefined, new FormData(e.currentTarget));
      if (result.codigo) setPideCodigo(true);
      if (result.error) setError(result.error);
      else if (!result.codigo) {
        /*
         * Volver a donde se iba, si el portero lo apunto al mandarnos aqui.
         * Se vuelve a comprobar en el cliente aunque el proxy ya lo valide:
         * este valor llega por la barra de direcciones y cualquiera puede
         * escribirlo a mano.
         */
        const next = params.get("next");
        const seguro = next && next.startsWith("/admin/") && !next.startsWith("//");
        router.replace(seguro ? next : "/admin");
      }
    } catch {
      setError("No se pudo contactar al servidor. Intente de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary flex items-center justify-center relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/20 blur-[150px] rounded-full point-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-accent/10 blur-[150px] rounded-full point-events-none" />

      <div className="relative z-10 bg-white/5 border border-white/10 p-10 rounded-3xl shadow-2xl backdrop-blur-xl w-full max-w-md text-white">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-primary/20 flex items-center justify-center rounded-2xl border border-primary/30">
             <Lock className="text-primary" size={32} />
          </div>
        </div>
        
        <div className="text-center mb-10">
          <h1 className="text-2xl font-black tracking-tight mb-2">Panel de Control</h1>
          <p className="text-white/60 font-light text-sm">Ingresa tus credenciales de superusuario</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
           <div className="space-y-2">
             <label className="text-xs font-bold uppercase tracking-wider text-white/50">Usuario</label>
             <input name="username" type="text" className="w-full bg-secondary/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-primary transition-colors" placeholder="voltacenergy" />
           </div>
           
           <div className="space-y-2">
             <label className="text-xs font-bold uppercase tracking-wider text-white/50">Contraseña</label>
             <input name="password" type="password" className="w-full bg-secondary/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-primary transition-colors" placeholder="••••••••" />
           </div>

           {/* Sesion larga, opcional y apagada por defecto. Marcarla es lo que
               hace utilizable el panel instalado como aplicacion: sin ella la
               sesion muere en ocho horas y hay que entrar cada manana. En un
               equipo compartido, no marcarla. */}
           <label className="flex cursor-pointer select-none items-center gap-3 pt-1 text-sm text-white/70 transition active:scale-[.99]">
             <input
               name="recordar"
               type="checkbox"
               className="h-4 w-4 shrink-0 accent-primary"
             />
             Mantener la sesión iniciada en este dispositivo
           </label>

           {pideCodigo && (
             <div className="space-y-2">
               <label htmlFor="codigo" className="text-sm font-bold text-white/80">El código de tu aplicación de verificación, o uno de respaldo</label>
               <input id="codigo" name="codigo" type="text" autoComplete="one-time-code" maxLength={12} required autoFocus className="w-full bg-secondary/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition-colors" />
             </div>
           )}

           {error && <p className="text-destructive text-sm font-medium text-center">{error}</p>}

           <div className="pt-4">
             <Button type="submit" disabled={loading} variant="accent" size="lg" className="h-12 w-full text-secondary text-sm font-bold tracking-widest uppercase shadow-xl shadow-accent/20">Ingresar</Button>
           </div>
        </form>
      </div>
    </div>
  );
}
