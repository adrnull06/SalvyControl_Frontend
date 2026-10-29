"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type KeyboardEvent,
} from "react";

import { api, apiPost } from "@/lib/api";
import { fechaHora, dinero } from "@/lib/formatters";
import DataTable from "@/components/ui/DataTable";
import { useListUrl } from "@/components/ui/ListControls";
import { Notice, useNotice } from "@/components/ui/Notice";
import GlobalSearch from "@/components/layout/GlobalSearch";
import PaqueteDetalleModal from "@/components/paquetes/PaqueteDetalleModal";


type Entrega = {
  idPaquete: number;
  codigoRastreo: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo: string;
  direccionDestino: string;
  observaciones: string | null;
  metodoEntrega: string;
  estado: string;
  codigoViaje: string | null;
  estadoCobro: string;
  total: string | null;
  montoPagado: string | null;
  saldoPendiente: string | null;
  fechaEntrega: string | null;
};

type RespuestaPaginada = {
  datos: Entrega[];
  paginacion: {
    pagina: number;
    porPagina: number;
    total: number;
    totalPaginas: number;
  };
};

type ResultadoCompletar = {
  mensaje: string;
  cambiados: number;
  sinCambio: number;
  noElegibles: number;
  noEncontrados: number;
};

type ConfirmacionEntrega = {
  paquetes: Entrega[];
  conSaldo: Entrega[];
};

function textoCobro(item: Entrega): string {
  if (item.estadoCobro === "Sin pago") {
    return "Sin pago registrado";
  }

  const saldo = Number(item.saldoPendiente ?? "0");

  if (saldo > 0) {
    return `Saldo pendiente: ${dinero(item.saldoPendiente)}`;
  }

  return "Sin saldo pendiente";
}

function badgeMetodo(metodo: string) {
  const texto = (metodo || "").trim();

  if (!texto) return "Entrega sin definir";

  return texto;
}

function EntregasContenido() {
  const { q, filter, page, update } = useListUrl();

  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  const [datos, setDatos] = useState<RespuestaPaginada | null>(null);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);

  const [busqueda, setBusqueda] = useState(q);
  const [paqueteSeleccionado, setPaqueteSeleccionado] = useState<number | null>(null);
  const [confirmacion, setConfirmacion] = useState<ConfirmacionEntrega | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);

    try {
      const params = new URLSearchParams({
        q,
        filtro: filter === "todos" ? "todas" : filter,
        pagina: String(page),
      });

      const respuesta = await api<RespuestaPaginada>(`/entregas?${params.toString()}`);
      setDatos(respuesta);
      setSeleccionados([]);
    } catch (error) {
      notificarError(error);
    } finally {
      setCargando(false);
    }
  }, [q, filter, page, notificarError]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    setBusqueda(q);
  }, [q]);

  function ejecutarBusqueda() {
    update({
      q: busqueda.trim(),
      pagina: "1",
    });
  }

  function onBuscarKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      ejecutarBusqueda();
    }
  }

  function prepararEntrega(ids: number[]) {
    if (ids.length === 0 || procesando) return;

    const elegibles = (datos?.datos ?? []).filter(
      (item) =>
        ids.includes(item.idPaquete) &&
        item.estado === "Listo para entregar"
    );

    if (elegibles.length === 0) {
      notificarError(
        new Error("No hay paquetes elegibles para completar la entrega.")
      );
      return;
    }

    const conSaldo = elegibles.filter(
      (item) =>
        item.estadoCobro === "Sin pago" ||
        Number(item.saldoPendiente ?? "0") > 0
    );

    setConfirmacion({
      paquetes: elegibles,
      conSaldo,
    });
  }

  async function completar() {
    if (!confirmacion || procesando) return;

    const ids = confirmacion.paquetes.map((item) => item.idPaquete);

    if (ids.length === 0) return;

    setProcesando(true);
    let ok = false;

    try {
      const respuesta = await apiPost<ResultadoCompletar>("/entregas/completar", {
        ids,
      });

      notificarExito(
        respuesta.mensaje || "Entregas procesadas correctamente."
      );

      ok = true;
      setConfirmacion(null);
      setSeleccionados([]);
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
    }

    if (ok) {
      void cargar();
    }
  }

  return (
    <div className="salvy-clients-prototype">
      <header className="page-header">
        <h1 className="page-title">Gestión de Entregas</h1>
        <div className="search-box-wrapper">
                  <GlobalSearch />
                </div>
      </header>

      <section className="panel">
        <div
          className="toolbar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div className="tabs">
            {[
              { value: "todos", label: "Todas" },
              { value: "listas", label: "Listas para Entrega" },
              { value: "hoy", label: "Entregadas Hoy" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={`tab ${filter === item.value ? "active" : ""}`}
                onClick={() =>
                  update({
                    filtro: item.value,
                    pagina: "1",
                  })
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginLeft: "auto",
            }}
          >
{seleccionados.length > 0 && (
  <button
    type="button"
    disabled={procesando || cargando}
    onClick={() => prepararEntrega(seleccionados)}
    style={{
      height: "40px",
      padding: "0 18px",
      border: "none",
      borderRadius: "10px",
      background: "#18b26b",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: 600,
      cursor: procesando ? "not-allowed" : "pointer",
      opacity: procesando ? 0.65 : 1,
      whiteSpace: "nowrap",
    }}
  >
    {procesando
      ? "Procesando..."
      : `Entregar seleccionados (${seleccionados.length})`}
  </button>
)}


            <input
              className="filter-input"
              type="search"
              placeholder="Filtrar por guía o cliente..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={onBuscarKeyDown}
              style={{
                minWidth: "280px",
              }}
            />
          </div>
        </div>

        <DataTable<Entrega>
          rows={datos?.datos ?? []}
          idKey="idPaquete"
          selected={seleccionados}
          onSelect={setSeleccionados}
          empty={cargando ? "Cargando entregas..." : "No se encontraron entregas."}
          columns={[
            {
              title: "Código Guía",
              render: (item) => (
                <div className="cell-client">
                  <button
                    type="button"
                    className="cell-strong"
                    style={{
                      color: "#2563eb",
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      textAlign: "left",
                      fontWeight: 700,
                    }}
                    onClick={() => setPaqueteSeleccionado(item.idPaquete)}
                    title={`Ver detalle de ${item.codigoRastreo}`}
                  >
                    {item.codigoRastreo}
                  </button>

                  {item.codigoViaje && (
                    <div className="cell-sub">
                      Viaje: {item.codigoViaje}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: "Cliente / Contacto",
              render: (item) => (
                <div className="cell-client">
                  <strong className="cell-strong">{item.clienteNombre}</strong>

                  <div className="cell-sub">
                    {item.clienteTelefono || "Sin teléfono"}
                  </div>

                  <div className="cell-sub">
                    {item.clienteCorreo || "Sin correo"}
                  </div>
                </div>
              ),
            },
            {
              title: "Dirección de Destino / Observación",
              render: (item) => (
                <div className="cell-origin">
                  <strong className="cell-strong">
                    {item.direccionDestino || "Sin dirección"}
                  </strong>

                  <div className="cell-desc">
                    {item.observaciones || "Sin observaciones"}
                  </div>

                  <div
                    style={{
                      marginTop: "8px",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        minHeight: "28px",
                        padding: "0 10px",
                        borderRadius: "8px",
                        background: "#eef2f7",
                        color: "#50627a",
                        fontSize: "13px",
                        fontWeight: 500,
                      }}
                    >
                      {badgeMetodo(item.metodoEntrega)}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              title: "Estado Cobro",
              render: (item) => (
                <div className="cell-origin">
                  <strong
                    className="cell-strong"
                    style={{
                      color:
                        item.estadoCobro === "Pagado"
                          ? "#15803d"
                          : item.estadoCobro === "Parcial"
                            ? "#2563eb"
                            : item.estadoCobro === "Pendiente"
                              ? "#b45309"
                              : "#111827",
                    }}
                  >
                    {item.estadoCobro}
                  </strong>

                  {item.estadoCobro === "Parcial" && (
                    <div
                      className="cell-desc"
                      style={{ color: "#2563eb" }}
                    >
                      Faltan {dinero(item.saldoPendiente)}
                    </div>
                  )}

                  {item.estadoCobro === "Sin pago" && (
                    <div className="cell-desc">
                      Importe sin definir
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: "Acción",
              render: (item) => {
                if (item.estado === "Entregado") {
                  return (
                    <div className="cell-origin">
                      <strong
                        className="cell-strong"
                        style={{ color: "#16a34a" }}
                      >
                        Entregada
                      </strong>

                      {item.fechaEntrega && (
                        <div className="cell-desc">
                          {fechaHora(item.fechaEntrega)}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="actions">
                    <button
                      type="button"
                      className="btn-sm outline"
                      disabled={
                        procesando ||
                        item.estado !== "Listo para entregar"
                      }
                      onClick={() => prepararEntrega([item.idPaquete])}
                    >
                      Completar
                    </button>
                  </div>
                );
              },
            },
          ]}
        />

        <div className="list-foot">
          <span className="list-info">
            Mostrando {datos?.datos.length ?? 0} de {datos?.paginacion.total ?? 0} entregas
          </span>

          <div className="pager">
            <button
              type="button"
              className="page-btn"
              disabled={page <= 1 || cargando}
              onClick={() =>
                update({
                  pagina: String(Math.max(1, page - 1)),
                })
              }
            >
              Anterior
            </button>

            <span className="page-info">
              Página {page} de {datos?.paginacion.totalPaginas ?? 1}
            </span>

            <button
              type="button"
              className="page-btn"
              disabled={
                cargando ||
                page >= (datos?.paginacion.totalPaginas ?? 1)
              }
              onClick={() =>
                update({
                  pagina: String(page + 1),
                })
              }
            >
              Siguiente
            </button>
          </div>
        </div>
      </section>

      {confirmacion && (
        <div className="modal-overlay show">
          <div
            className="modal sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmar-entrega"
          >
            <h2 id="titulo-confirmar-entrega">Confirmar entrega</h2>

            <p>
              ¿Confirmar la entrega de{" "}
              <strong>{confirmacion.paquetes.length}</strong> paquete(s)?
            </p>

            {confirmacion.conSaldo.length > 0 && (
              <div
                style={{
                  marginTop: 18,
                  padding: 14,
                  borderRadius: 10,
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  textAlign: "left",
                }}
              >
                <strong
                  style={{
                    display: "block",
                    color: "#fbbf24",
                    fontSize: 14,
                    marginBottom: 10,
                  }}
                >
                  Atención: cobros pendientes
                </strong>

                <p
                  style={{
                    color: "#e2e8f0",
                    marginBottom: 12,
                  }}
                >
                  {confirmacion.conSaldo.length} paquete(s) tienen cobros pendientes
                  o sin registrar.
                </p>

                <ul
                  style={{
                    paddingLeft: 18,
                    margin: 0,
                    color: "#e2e8f0",
                    fontSize: 12,
                    lineHeight: 1.7,
                    maxHeight: 180,
                    overflowY: "auto",
                  }}
                >
                  {confirmacion.conSaldo.map((item) => (
                    <li key={item.idPaquete}>
                      <strong>{item.codigoRastreo}</strong>: {textoCobro(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div
              className="m-actions"
              style={{ justifyContent: "center" }}
            >
              <button
                type="button"
                className="mbtn cancel"
                disabled={procesando}
                onClick={() => setConfirmacion(null)}
              >
                Cancelar
              </button>

              <button
                type="button"
                className="mbtn ok"
                disabled={procesando}
                onClick={() => void completar()}
              >
                {procesando ? "Procesando..." : "Confirmar entrega"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PaqueteDetalleModal
        idPaquete={paqueteSeleccionado}
        onClose={() => setPaqueteSeleccionado(null)}
      />

      <Notice notice={aviso.notice} onDismiss={aviso.clear} />
    </div>
  );
}

export default function EntregasPage() {
  return (
    <Suspense fallback={<p>Cargando entregas...</p>}>
      <EntregasContenido />
    </Suspense>
  );
}