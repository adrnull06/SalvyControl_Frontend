
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import {
  type ResultadoBusqueda,
  destinoResultado,
  tituloResultado,
  descripcionResultado,
} from "@/components/layout/GlobalSearch";
import { Notice, useNotice } from "@/components/ui/Notice";

function BuscarContenido() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const aviso = useNotice();

  const [datos, setDatos] = useState<ResultadoBusqueda[]>([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (q.length < 2) {
      setDatos([]);
      return;
    }

    const controller = new AbortController();
    let activo = true;

    async function cargar() {
      setCargando(true);
      try {
        const respuesta = await api<{
          datos: ResultadoBusqueda[];
        }>(
          `/buscar?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (activo) setDatos(respuesta.datos);
      } catch (error) {
        if (activo && !controller.signal.aborted) {
          aviso.error(error);
        }
      } finally {
        if (activo) setCargando(false);
      }
    }

    void cargar();

    return () => {
      activo = false;
      controller.abort();
    };
  }, [q]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Búsqueda general</h1>
          <p>
            {q.length < 2
              ? "Escribe al menos dos caracteres."
              : `Resultados para: "${q}"`}
          </p>
        </div>
      </header>

      <section className="simple-card">
        {cargando ? (
          <p>Cargando resultados...</p>
        ) : datos.length === 0 ? (
          <p>No hay resultados para mostrar.</p>
        ) : (
          <div className="salvy-search-page-list">
            {datos.map((item) => (
              <Link
                key={`${item.tipo}-${item.id}`}
                href={destinoResultado(item)}
                className="salvy-search-page-item"
              >
                <span className="salvy-search-result-type">
                  {item.tipo}
                </span>
                <strong>{tituloResultado(item)}</strong>
                <p>{descripcionResultado(item)}</p>
                {item.tipo === "cliente" && (
                  <small>
                    {item.totalPaquetes} paquetes asociados
                  </small>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>

      <Notice notice={aviso.notice} onDismiss={aviso.clear} />
    </div>
  );
}

export default function BuscarPage() {
  return (
    <Suspense fallback={<p>Cargando búsqueda...</p>}>
      <BuscarContenido />
    </Suspense>
  );
}
