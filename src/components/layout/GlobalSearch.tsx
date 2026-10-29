"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { api } from "@/lib/api";

type ResultadoPaquete = {
  tipo: "paquete";
  id: number;
  codigo: string;
  clienteNombre: string;
  clienteTelefono: string;
  estado: string;
  codigoViaje: string | null;
  pesoLibras: string;
  busqueda: string;
};

type ResultadoViaje = {
  tipo: "viaje";
  id: number;
  codigo: string;
  ruta: string;
  estado: string;
  fechaSalida: string;
  fechaLlegada: string;
  totalPaquetes: number;
  busqueda: string;
};

type ResultadoCliente = {
  tipo: "cliente";
  id: number;
  nombre: string;
  correo: string;
  telefono: string;
  totalPaquetes: number;
  busqueda: string;
};

export type ResultadoBusqueda = ResultadoPaquete | ResultadoViaje | ResultadoCliente;

export function destinoResultado(resultado: ResultadoBusqueda): string {
  const destino = {
    paquete: "/paquetes",
    viaje: "/viajes",
    cliente: "/clientes",
  }[resultado.tipo];
  return `${destino}?q=${encodeURIComponent(resultado.busqueda)}`;
}

export function tituloResultado(resultado: ResultadoBusqueda): string {
  return resultado.tipo === "cliente" ? resultado.nombre : resultado.codigo;
}

export function descripcionResultado(resultado: ResultadoBusqueda): string {
  switch (resultado.tipo) {
    case "paquete":
      return `${resultado.clienteNombre} · ${resultado.estado} · ${resultado.codigoViaje ?? "Sin viaje"}`;
    case "viaje":
      return `${resultado.ruta} · ${resultado.estado} · ${resultado.totalPaquetes} paquetes`;
    case "cliente":
      return `${resultado.correo} · ${resultado.telefono} · ${resultado.totalPaquetes} paquetes`;
  }
}

export default function GlobalSearch() {
  const router = useRouter();
  const contenedor = useRef<HTMLDivElement>(null);
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function cerrarFuera(evento: PointerEvent) {
      if (contenedor.current && !contenedor.current.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }
    document.addEventListener("pointerdown", cerrarFuera);
    return () => document.removeEventListener("pointerdown", cerrarFuera);
  }, []);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) {
      setResultados([]);
      setCargando(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    const temporizador = window.setTimeout(async () => {
      setCargando(true);
      setError("");
      try {
        const respuesta = await api<{ datos: ResultadoBusqueda[] }>(
          `/buscar?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (!controller.signal.aborted) {
          setResultados(respuesta.datos.slice(0, 3));
        }
      } catch {
        if (!controller.signal.aborted) {
          setResultados([]);
          setError("No se pudo realizar la búsqueda.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(temporizador);
      controller.abort();
    };
  }, [texto]);

  function irAlResultado(resultado: ResultadoBusqueda) {
    setAbierto(false);
    setTexto("");
    setResultados([]);
    router.push(destinoResultado(resultado));
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const q = texto.trim();
    if (q.length < 2) return;
    setAbierto(false);
    router.push(`/buscar?q=${encodeURIComponent(q)}`);
  }

  return (
    <div className="salvy-global-search-prototype" ref={contenedor}>
      <form role="search" onSubmit={enviar} className="sb-search-form">
        <Search size={20} className="sb-search-icon" />
        <input
          type="search"
          aria-label="Buscar en todo SalvyBox"
          aria-expanded={abierto && texto.trim().length >= 2}
          aria-controls="salvy-search-results"
          placeholder="Búsqueda General"
          maxLength={100}
          value={texto}
          onFocus={() => setAbierto(true)}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAbierto(false);
          }}
        />
      </form>

      {abierto && texto.trim().length >= 2 && (
        <div id="salvy-search-results" className="salvy-global-search-results">
          {cargando ? (
            <p role="status">Buscando...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : resultados.length === 0 ? (
            <p>No se encontraron resultados.</p>
          ) : (
            resultados.map((resultado) => (
              <button
                key={`${resultado.tipo}-${resultado.id}`}
                type="button"
                className="salvy-search-result"
                onClick={() => irAlResultado(resultado)}
              >
                <span className="salvy-search-result-type">{resultado.tipo}</span>
                <strong>{tituloResultado(resultado)}</strong>
                <small>{descripcionResultado(resultado)}</small>
              </button>
            ))
          )}

          <button
            type="button"
            className="salvy-search-see-all"
            onClick={() => {
              setAbierto(false);
              router.push(`/buscar?q=${encodeURIComponent(texto.trim())}`);
            }}
          >
            Abrir resultados de búsqueda
          </button>
        </div>
      )}
    </div>
  );
}