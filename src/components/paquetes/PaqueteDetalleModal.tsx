
"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fechaHora } from "@/lib/formatters";

type PaqueteDetalle = {
  idPaquete: number;
  codigoRastreo: string;
  clienteNombre: string;
  estado: string;
  fechaHoraRecepcion: string | null;
  codigoViaje: string | null;
};

type Props = {
  idPaquete: number | null;
  onClose: () => void;
};

export default function PaqueteDetalleModal({
  idPaquete,
  onClose,
}: Props) {
  const [paquete, setPaquete] =
    useState<PaqueteDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (idPaquete === null) return;

    const controller = new AbortController();

    setPaquete(null);
    setError("");
    setCargando(true);

    api<{ paquete: PaqueteDetalle }>(
      `/paquetes/${idPaquete}`,
      { signal: controller.signal }
    )
      .then(({ paquete }) => {
        if (!controller.signal.aborted) {
          setPaquete(paquete);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo consultar el paquete."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [idPaquete]);

  useEffect(() => {
    if (idPaquete === null) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", escape);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", escape);
    };
  }, [idPaquete, onClose]);

  if (idPaquete === null) return null;

  const filas = paquete
    ? [
        ["Cliente:", paquete.clienteNombre],
        ["Estado:", paquete.estado],
        [
          "Recibido:",
          paquete.fechaHoraRecepcion
            ? fechaHora(paquete.fechaHoraRecepcion)
            : "Sin fecha",
        ],
        ["Viaje:", paquete.codigoViaje || "Sin viaje"],
      ]
    : [];

  return (
    <div className="modal-overlay show">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalle-paquete-pagos"
        style={{
          width: "min(100%, 585px)",
          padding: "32px 36px",
        }}
      >
        <h2
          id="detalle-paquete-pagos"
          style={{
            textAlign: "center",
            marginBottom: 24,
          }}
        >
          Detalle: {paquete?.codigoRastreo ?? "Paquete"}
        </h2>

        {cargando && (
          <p style={{ textAlign: "center", color: "#cbd5e1" }}>
            Cargando información...
          </p>
        )}

        {error && (
          <p
            role="alert"
            style={{ textAlign: "center", color: "#fca5a5" }}
          >
            {error}
          </p>
        )}

        {paquete && !cargando && (
          <div>
            {filas.map(([etiqueta, valor]) => (
              <div
                key={etiqueta}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 14,
                  alignItems: "center",
                  padding: "13px 0",
                  borderBottom: "1px solid #30343a",
                }}
              >
                <span style={{ color: "#b7bfcc" }}>
                  {etiqueta}
                </span>
                <strong
                  style={{
                    color: "white",
                    textAlign: "right",
                    overflowWrap: "anywhere",
                  }}
                >
                  {valor}
                </strong>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 28,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "#fff",
              color: "#111827",
              border: 0,
              borderRadius: 9,
              padding: "13px 25px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
