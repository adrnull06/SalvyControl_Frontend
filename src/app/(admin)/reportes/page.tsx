
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { api, ApiError } from "@/lib/api";
import { dinero } from "@/lib/formatters";
import GlobalSearch from "@/components/layout/GlobalSearch";
import { Notice, useNotice } from "@/components/ui/Notice";

type ResumenReportes = {
  ingresosMes: {
    actual: string;
    anterior: string;
    variacionPorcentaje: number | null;
  };
  porCobrar: {
    monto: string;
    paquetes: number;
  };
  paquetesSinPago: number;
};

type TipoReporte = "financiero" | "paquetes" | "viajes";
type FormatoReporte = "pdf" | "excel";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000"
).replace(/\/+$/, "");

function fechaActualSV(): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/El_Salvador",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const obtener = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value ?? "";

  return `${obtener("year")}-${obtener("month")}-${obtener("day")}`;
}

function formatoVariacion(valor: number | null): string {
  if (valor === null || !Number.isFinite(valor)) {
    return "Variación no disponible";
  }

  const signo = valor > 0 ? "+" : "";

  return `${signo}${valor.toFixed(1)}% vs mes anterior`;
}

export default function ReportesPage() {
  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  const [resumen, setResumen] =
    useState<ResumenReportes | null>(null);

  const [cargando, setCargando] = useState(true);
  const [descargando, setDescargando] = useState(false);

  const [tipo, setTipo] = useState<TipoReporte>("financiero");
  const [formato, setFormato] =
    useState<FormatoReporte>("pdf");

  const [desde, setDesde] = useState(() => {
    return `${fechaActualSV().slice(0, 7)}-01`;
  });

  const [hasta, setHasta] = useState(fechaActualSV);

  const fechaHoy = fechaActualSV();

  // ============================================
  // CONSULTAR RESUMEN DE REPORTES
  // ============================================

  const cargarResumen = useCallback(async () => {
    setCargando(true);

    try {
      const respuesta = await api<ResumenReportes>(
        "/reportes/resumen"
      );

      setResumen(respuesta);
    } catch (error) {
      notificarError(error);
    } finally {
      setCargando(false);
    }
  }, [notificarError]);

  useEffect(() => {
    void cargarResumen();
  }, [cargarResumen]);

  // ============================================
  // GENERAR Y DESCARGAR REPORTE
  // ============================================

  async function descargar(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (descargando) return;

    if (!desde || !hasta) {
      notificarError(
        new Error("Selecciona ambas fechas.")
      );
      return;
    }

    if (hasta < desde) {
      notificarError(
        new Error(
          "La fecha final no puede ser anterior a la inicial."
        )
      );
      return;
    }

    if (hasta > fechaActualSV()) {
      notificarError(
        new Error(
          "La fecha final no puede ser posterior a hoy."
        )
      );
      return;
    }

    const inicio = Date.parse(
      `${desde}T00:00:00Z`
    );

    const fin = Date.parse(
      `${hasta}T00:00:00Z`
    );

    const dias = (fin - inicio) / 86400000 + 1;

    if (
      !Number.isFinite(dias) ||
      dias < 1 ||
      dias > 366
    ) {
      notificarError(
        new Error(
          "El rango debe comprender entre 1 y 366 días."
        )
      );
      return;
    }

    setDescargando(true);

    try {
      const parametros = new URLSearchParams({
        desde,
        hasta,
        formato,
      });

      const respuesta = await fetch(
        `${API_URL}/api/reportes/${tipo}?${parametros.toString()}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      if (!respuesta.ok) {
        const cuerpo = await respuesta
          .json()
          .catch(() => null);

        if (respuesta.status === 401) {
          window.dispatchEvent(
            new Event("salvy:sesion-expirada")
          );
        }

        throw new ApiError(
          respuesta.status,
          cuerpo?.error?.codigo ?? "ERROR_REPORTE",
          cuerpo?.error?.mensaje ??
            "No se pudo generar el reporte."
        );
      }

      const contenido = await respuesta.blob();

      if (contenido.size === 0) {
        throw new Error(
          "El servidor devolvió un reporte vacío."
        );
      }

      const url = URL.createObjectURL(contenido);

      const enlace = document.createElement("a");

      enlace.href = url;
      enlace.download =
        `salvybox_${tipo}_${desde}_${hasta}.` +
        (formato === "pdf" ? "pdf" : "xlsx");

      document.body.appendChild(enlace);

      enlace.click();
      enlace.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      notificarExito(
        "Reporte descargado correctamente."
      );
    } catch (error) {
      notificarError(error);
    } finally {
      setDescargando(false);
    }
  }

  const variacion =
    resumen?.ingresosMes.variacionPorcentaje ?? null;

  const colorVariacion =
    variacion === null
      ? "#64748b"
      : variacion >= 0
        ? "#16a34a"
        : "#dc2626";

  // ============================================
  // INTERFAZ
  // ============================================

  return (
    <div className="salvy-clients-prototype">
      {/* ENCABEZADO */}
      <header className="page-header">
        <h1 className="page-title">
          Reportes y Estadísticas
        </h1>
        <div className="search-box-wrapper">
                          <GlobalSearch />
                        </div>
      </header>

      {/* PANEL PRINCIPAL */}
      <section className="sr-panel">
        {/* INDICADORES */}
        <div className="sr-summary-grid">
          <article className="sr-summary-card">
            <span className="sr-card-label">
              INGRESOS TOTALES (MES)
            </span>

            <strong className="sr-card-value">
              {cargando
                ? "Cargando..."
                : dinero(
                    resumen?.ingresosMes.actual ?? "0"
                  )}
            </strong>

            <span
              className="sr-card-caption"
              style={{ color: colorVariacion }}
            >
              {cargando
                ? "Consultando información..."
                : formatoVariacion(variacion)}
            </span>
          </article>

          <article className="sr-summary-card">
            <span className="sr-card-label">
              CUENTAS POR COBRAR
            </span>

            <strong className="sr-card-value sr-debt">
              {cargando
                ? "Cargando..."
                : dinero(
                    resumen?.porCobrar.monto ?? "0"
                  )}
            </strong>

            <span className="sr-card-caption">
              {cargando
                ? "Consultando información..."
                : `${
                    resumen?.porCobrar.paquetes ?? 0
                  } paquetes con saldo pendiente`}
            </span>

            {!cargando &&
              (resumen?.paquetesSinPago ?? 0) > 0 && (
                <span className="sr-extra-info">
                  {resumen?.paquetesSinPago} paquetes sin
                  pago registrado
                </span>
              )}
          </article>
        </div>

        {/* GENERADOR */}
        <section className="sr-generator">
          <div className="sr-generator-header">
            <h2>
              GENERADOR DE REPORTE PERSONALIZADO
            </h2>
          </div>

          <form
            className="sr-form"
            onSubmit={descargar}
          >
            <div className="sr-form-grid">
              {/* TIPO DE REPORTE */}
              <div className="sr-field">
                <label htmlFor="sr-tipo">
                  Título del reporte
                </label>

                <select
                  id="sr-tipo"
                  value={tipo}
                  disabled={descargando}
                  onChange={(evento) => {
                    setTipo(
                      evento.target.value as TipoReporte
                    );
                  }}
                >
                  <option value="financiero">
                    Financiero (Ingresos y Pagos)
                  </option>

                  <option value="paquetes">
                    Paquetes (Estados y Seguimiento)
                  </option>

                  <option value="viajes">
                    Viajes (Rutas y Movimientos)
                  </option>
                </select>
              </div>

              {/* FECHA DE INICIO */}
              <div className="sr-field">
                <label htmlFor="sr-desde">
                  Fecha de Inicio
                </label>

                <input
                  id="sr-desde"
                  type="date"
                  required
                  max={hasta || fechaHoy}
                  value={desde}
                  disabled={descargando}
                  onChange={(evento) => {
                    setDesde(evento.target.value);
                  }}
                />
              </div>

              {/* FECHA DE FIN */}
              <div className="sr-field">
                <label htmlFor="sr-hasta">
                  Fecha de Fin
                </label>

                <input
                  id="sr-hasta"
                  type="date"
                  required
                  min={desde}
                  max={fechaHoy}
                  value={hasta}
                  disabled={descargando}
                  onChange={(evento) => {
                    setHasta(evento.target.value);
                  }}
                />
              </div>

              {/* BOTÓN */}
              <div className="sr-submit-wrap">
                <button
                  className="sr-submit"
                  type="submit"
                  disabled={descargando}
                >
                  {descargando
                    ? "Generando..."
                    : "Generar Reporte"}
                </button>
              </div>
            </div>

            {/* FORMATO DE DESCARGA */}
            <div className="sr-format-row">
              <span>Formato de descarga:</span>

              <div className="sr-format-options">
                <label>
                  <input
                    type="radio"
                    name="formatoReporte"
                    value="pdf"
                    checked={formato === "pdf"}
                    disabled={descargando}
                    onChange={() => {
                      setFormato("pdf");
                    }}
                  />
                  PDF
                </label>

                <label>
                  <input
                    type="radio"
                    name="formatoReporte"
                    value="excel"
                    checked={formato === "excel"}
                    disabled={descargando}
                    onChange={() => {
                      setFormato("excel");
                    }}
                  />
                  Excel
                </label>
              </div>
            </div>
          </form>
        </section>
      </section>

      <Notice
        notice={aviso.notice}
        onDismiss={aviso.clear}
      />

      {/* ESTILOS EXCLUSIVOS DE REPORTES */}
      <style jsx>{`
        .salvy-reports-prototype {
          width: 100%;
          min-width: 0;
        }

        .salvy-reports-prototype .page-header {
          display: flex;
          align-items: center;
          margin-bottom: 26px;
          min-height: 58px;
        }

        .salvy-reports-prototype .page-title {
          margin: 0;
          color: #003bef;
          font-size: 36px;
          line-height: 1.15;
          font-weight: 700;
          letter-spacing: -0.7px;
        }

        .sr-panel {
          background: #f8fafc;
          border-radius: 23px;
          padding: 20px 18px 26px;
          display: flex;
          flex-direction: column;
          gap: 28px;
          width: 100%;
        }

        .sr-summary-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .sr-summary-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 22px 24px;
          min-height: 138px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
        }

        .sr-card-label {
          color: #94a3b8;
          font-size: 12px;
          font-weight: 500;
          letter-spacing: 0.4px;
          text-transform: uppercase;
          margin-bottom: 10px;
        }

        .sr-card-value {
          display: block;
          font-size: 32px;
          font-weight: 700;
          line-height: 1.2;
          color: #0f172a;
          margin-bottom: 7px;
          font-variant-numeric: tabular-nums;
        }

        .sr-debt {
          color: #dc2626;
        }

        .sr-card-caption {
          display: block;
          font-size: 12px;
          color: #64748b;
          line-height: 1.5;
        }

        .sr-extra-info {
          color: #94a3b8;
          font-size: 11px;
          margin-top: 5px;
        }

        .sr-generator {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 24px;
          width: 100%;
        }

        .sr-generator-header {
          margin-bottom: 14px;
        }

        .sr-generator h2 {
          margin: 0;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.25px;
          color: #0f172a;
        }

        .sr-form {
          width: 100%;
        }

        .sr-form-grid {
          display: grid;
          grid-template-columns:
            minmax(0, 1.3fr)
            minmax(0, 1fr)
            minmax(0, 1fr)
            170px;
          align-items: end;
          gap: 14px;
        }

        .sr-field {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .sr-field label {
          color: #64748b;
          font-size: 12px;
          font-weight: 400;
        }

        .sr-field input,
        .sr-field select {
          display: block;
          height: 44px;
          width: 100%;
          min-width: 0;
          border: 1px solid transparent;
          border-radius: 8px;
          background: #f2f4f8;
          padding: 0 14px;
          color: #111827;
          font-size: 13px;
          outline: none;
        }

        .sr-field input:focus,
        .sr-field select:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.1);
        }

        .sr-submit-wrap {
          min-width: 0;
        }

        .sr-submit {
          width: 100%;
          min-height: 44px;
          border: 0;
          border-radius: 8px;
          background: #2563eb;
          color: #ffffff;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
          white-space: nowrap;
        }

        .sr-submit:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .sr-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .sr-format-row {
          display: flex;
          align-items: center;
          gap: 18px;
          flex-wrap: wrap;
          margin-top: 18px;
          padding-top: 14px;
          border-top: 1px solid #eef0f4;
          color: #64748b;
          font-size: 12px;
        }

        .sr-format-options {
          display: flex;
          align-items: center;
          gap: 20px;
        }

        .sr-format-options label {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          cursor: pointer;
          color: #334155;
          font-weight: 500;
        }

        .sr-format-options input {
          accent-color: #2563eb;
          cursor: pointer;
        }

        @media (max-width: 1200px) {
          .sr-form-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 768px) {
          .salvy-reports-prototype .page-title {
            font-size: 28px;
          }

          .sr-summary-grid {
            grid-template-columns: 1fr;
          }

          .sr-panel {
            padding: 16px;
            gap: 18px;
          }

          .sr-generator {
            padding: 18px;
          }

          .sr-form-grid {
            grid-template-columns: 1fr;
          }

          .sr-submit-wrap {
            margin-top: 4px;
          }

          .sr-card-value {
            font-size: 28px;
          }
        }

        @media (max-width: 480px) {
          .salvy-reports-prototype .page-title {
            font-size: 25px;
          }

          .sr-summary-card {
            padding: 18px;
          }

          .sr-generator h2 {
            font-size: 13px;
          }
        }
      `}</style>
    </div>
  );
}
