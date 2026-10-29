
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { api, apiPost } from "@/lib/api";
import { dinero, fechaHora } from "@/lib/formatters";
import {
  aCentavos,
  centavosADolares,
  importeValido,
  fechaPagoISO,
  fechaInputSV,
} from "@/lib/montos";

import DataTable from "@/components/ui/DataTable";
import { Notice, useNotice } from "@/components/ui/Notice";
import GlobalSearch from "@/components/layout/GlobalSearch";
import PaqueteDetalleModal from "@/components/paquetes/PaqueteDetalleModal";


type Catalogo = {
  id: number;
  nombre: string;
};

type Catalogos = {
  canalesPago: Catalogo[];
  metodosPago: Catalogo[];
};

type PaqueteOpcion = {
  idPaquete: number;
  codigoRastreo: string;
  tiendaProcedencia: string;
  clienteNombre: string;
  estado: string;
  tienePago: boolean;
};

type Abono = {
  idAbono: number;
  monto: string;
  fechaPago: string;
  idCanalPago: number;
  canal: string;
  idMetodoPago: number;
  metodo: string;
  registradoPor: string | null;
};

type Pago = {
  idPago: number;
  idPaquete: number;
  codigoRastreo: string;
  tiendaProcedencia: string;
  clienteNombre: string;
  costoServicio: string;
  costoCompra: string;
  total: string;
  montoPagado: string;
  saldoPendiente: string;
  estadoPago: "Pendiente" | "Parcial" | "Pagado";
  ultimoPago: string | null;
  idCanalPago: number | null;
  canal: string | null;
  idMetodoPago: number | null;
  metodo: string | null;
  ultimoAbonoMonto: string | null;
  fechaCreacion: string;
};

type PagoDetalle = Pago & {
  abonos: Abono[];
};

type Paginado<T> = {
  datos: T[];
  paginacion: {
    pagina: number;
    porPagina: number;
    total: number;
    totalPaginas: number;
  };
};

type FormPago = {
  idPaquete: number;
  costoServicio: string;
  costoCompra: string;
  importeCancelado: string;
  fechaPago: string;
  idCanalPago: number;
  idMetodoPago: number;
};

type FormAbono = {
  monto: string;
  fechaPago: string;
  idCanalPago: number;
  idMetodoPago: number;
};

type Confirmacion =
  | {
      tipo: "pago";
      ids: number[];
    }
  | {
      tipo: "abono";
      id: number;
    }
  | null;

// =============================================
// FORMULARIOS INICIALES
// =============================================

const nuevoPago = (): FormPago => ({
  idPaquete: 0,
  costoServicio: "",
  costoCompra: "0",
  importeCancelado: "0",
  fechaPago: fechaInputSV(),
  idCanalPago: 0,
  idMetodoPago: 0,
});

const nuevoAbono = (): FormAbono => ({
  monto: "",
  fechaPago: fechaInputSV(),
  idCanalPago: 0,
  idMetodoPago: 0,
});


function PagosContenido() {
  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  // Listado
  const [listado, setListado] =
    useState<Paginado<Pago> | null>(null);

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);

  // Filtros
  const [pagina, setPagina] = useState(1);
  const [filtro, setFiltro] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [q, setQ] = useState("");

  // Selección
  const [seleccionados, setSeleccionados] =
    useState<number[]>([]);

  // Catálogos
  const [catalogos, setCatalogos] =
    useState<Catalogos | null>(null);

  const [opciones, setOpciones] =
    useState<PaqueteOpcion[]>([]);

  const [busquedaPaquete, setBusquedaPaquete] =
    useState("");

  // Formulario de pagos
  const [mostrarFormulario, setMostrarFormulario] =
    useState(false);

  const [editando, setEditando] =
    useState<PagoDetalle | null>(null);

  const [form, setForm] =
    useState<FormPago>(nuevoPago);

  // Detalle y abonos
  const [detalle, setDetalle] =
    useState<PagoDetalle | null>(null);

  const [formAbono, setFormAbono] =
    useState<FormAbono>(nuevoAbono);

  const [editandoAbono, setEditandoAbono] =
    useState<number | null>(null);

  // Detalle del paquete
  const [paqueteSeleccionado, setPaqueteSeleccionado] =
    useState<number | null>(null);

  // Confirmaciones de eliminación
  const [confirmacion, setConfirmacion] =
    useState<Confirmacion>(null);

  // =============================================
  // CONSULTAR LISTADO
  // =============================================

  const cargar = useCallback(async () => {
    setCargando(true);

    try {
      const params = new URLSearchParams({
        pagina: String(pagina),
        q,
        filtro,
      });

      const respuesta = await api<Paginado<Pago>>(
        `/pagos?${params.toString()}`
      );

      setListado(respuesta);
      setSeleccionados([]);
    } catch (error) {
      notificarError(error);
    } finally {
      setCargando(false);
    }
  }, [pagina, q, filtro, notificarError]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    let activo = true;

    api<Catalogos>("/catalogos")
      .then((respuesta) => {
        if (activo) {
          setCatalogos(respuesta);
        }
      })
      .catch((error) => {
        if (activo) {
          notificarError(error);
        }
      });

    return () => {
      activo = false;
    };
  }, [notificarError]);


  useEffect(() => {
    if (!mostrarFormulario || editando) {
      return;
    }

    const controlador = new AbortController();

    const temporizador = window.setTimeout(async () => {
      try {
        const respuesta = await api<{
          datos: PaqueteOpcion[];
        }>(
          `/paquetes/opciones?q=${encodeURIComponent(
            busquedaPaquete
          )}`,
          {
            signal: controlador.signal,
          }
        );

        if (!controlador.signal.aborted) {
          setOpciones(respuesta.datos ?? []);
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          notificarError(error);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [
    mostrarFormulario,
    editando,
    busquedaPaquete,
    notificarError,
  ]);

  const canales = catalogos?.canalesPago ?? [];
  const metodos = catalogos?.metodosPago ?? [];

  function catalogoReal(
    lista: Catalogo[],
    id: number
  ) {
    return lista.some(
      (item) =>
        item.id === id &&
        item.nombre !== "Por definir"
    );
  }

  // =============================================
  // ABRIR NUEVO PAGO
  // =============================================

  function abrirNuevo() {
    if (procesando) return;

    setEditando(null);
    setForm(nuevoPago());
    setBusquedaPaquete("");
    setOpciones([]);
    setMostrarFormulario(true);
  }

  // =============================================
  // EDITAR PAGO
  // =============================================

  async function abrirEdicion(id: number) {
    if (procesando) return;

    try {
      const { pago } = await api<{
        pago: PagoDetalle;
      }>(`/pagos/${id}`);

      setEditando(pago);

      setForm({
        idPaquete: pago.idPaquete,
        costoServicio: pago.costoServicio,
        costoCompra: pago.costoCompra,
        importeCancelado: "0",
        fechaPago: fechaInputSV(),
        idCanalPago: pago.idCanalPago ?? 0,
        idMetodoPago: pago.idMetodoPago ?? 0,
      });

      setMostrarFormulario(true);
    } catch (error) {
      notificarError(error);
    }
  }

 
  async function abrirDetalle(id: number) {
    try {
      const respuesta = await api<{
        pago: PagoDetalle;
      }>(`/pagos/${id}`);

      setDetalle(respuesta.pago);
      setFormAbono(nuevoAbono());
      setEditandoAbono(null);
    } catch (error) {
      notificarError(error);
    }
  }

 
  const servicioCentavos =
    aCentavos(form.costoServicio);

  const compraCentavos =
    aCentavos(form.costoCompra || "0");

  const totalVista =
    servicioCentavos === null ||
    compraCentavos === null
      ? null
      : servicioCentavos + compraCentavos;

  async function guardarPago(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (procesando) return;

    if (
      !importeValido(form.costoServicio) ||
      !importeValido(form.costoCompra || "0") ||
      totalVista === null ||
      totalVista <= 0 ||
      totalVista > 9999999999
    ) {
      notificarError(
        new Error(
          "Revisa los costos. El total debe ser mayor que cero."
        )
      );
      return;
    }

    const anticipo = aCentavos(
      form.importeCancelado || "0"
    );

    if (
      anticipo === null ||
      anticipo > totalVista
    ) {
      notificarError(
        new Error(
          "El abono inicial no puede superar el total."
        )
      );
      return;
    }

    if (editando) {
      const pagado = aCentavos(
        editando.montoPagado
      );

      if (
        pagado !== null &&
        totalVista < pagado
      ) {
        notificarError(
          new Error(
            "El total no puede ser menor a lo cobrado."
          )
        );
        return;
      }
    } else {
      if (!form.idPaquete) {
        notificarError(
          new Error("Selecciona un paquete.")
        );
        return;
      }

      if (
        anticipo > 0 &&
        (
          !catalogoReal(
            canales,
            form.idCanalPago
          ) ||
          !catalogoReal(
            metodos,
            form.idMetodoPago
          )
        )
      ) {
        notificarError(
          new Error(
            "Selecciona un canal y método de pago válidos."
          )
        );
        return;
      }
    }

    setProcesando(true);

    let guardado = false;

    try {
      const cuerpo: Record<string, unknown> = {
        costoServicio: Number(
          form.costoServicio
        ),
        costoCompra: Number(
          form.costoCompra || "0"
        ),
      };

      if (!editando) {
        cuerpo.idPaquete = form.idPaquete;

        cuerpo.importeCancelado = Number(
          form.importeCancelado || "0"
        );

        if (anticipo > 0) {
          cuerpo.fechaPago = fechaPagoISO(
            form.fechaPago
          );
        }
      }

      if (
        !editando ||
        editando.abonos.length === 0
      ) {
        if (form.idCanalPago) {
          cuerpo.idCanalPago =
            form.idCanalPago;
        }

        if (form.idMetodoPago) {
          cuerpo.idMetodoPago =
            form.idMetodoPago;
        }
      }

      const respuesta = await api<{
        mensaje: string;
      }>(
        editando
          ? `/pagos/${editando.idPago}`
          : "/pagos",
        {
          method: editando
            ? "PATCH"
            : "POST",
          body: JSON.stringify(cuerpo),
        }
      );

      guardado = true;

      setMostrarFormulario(false);
      setEditando(null);

      notificarExito(
        respuesta.mensaje ||
          "Pago guardado correctamente."
      );
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
    }

    if (guardado) {
      void cargar();
    }
  }

  // =============================================
  // GUARDAR ABONO
  // =============================================

  async function guardarAbono(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (!detalle || procesando) return;

    const centavos = aCentavos(
      formAbono.monto
    );

    if (
      centavos === null ||
      centavos <= 0 ||
      centavos > 9999999999
    ) {
      notificarError(
        new Error("Monto inválido.")
      );
      return;
    }

    const anterior =
      editandoAbono !== null
        ? detalle.abonos.find(
            (a) =>
              a.idAbono === editandoAbono
          )
        : null;

    const saldo = aCentavos(
      detalle.saldoPendiente
    );

    const montoOriginal = anterior
      ? aCentavos(anterior.monto) ?? 0
      : 0;

    if (
      saldo !== null &&
      centavos > saldo + montoOriginal
    ) {
      notificarError(
        new Error(
          "El abono excede el saldo disponible."
        )
      );
      return;
    }

    if (
      !catalogoReal(
        canales,
        formAbono.idCanalPago
      ) ||
      !catalogoReal(
        metodos,
        formAbono.idMetodoPago
      )
    ) {
      notificarError(
        new Error(
          "Selecciona un canal y método válidos."
        )
      );
      return;
    }

    setProcesando(true);

    let guardado = false;

    try {
      const cuerpo = {
        monto: Number(formAbono.monto),
        fechaPago: fechaPagoISO(
          formAbono.fechaPago
        ),
        idCanalPago:
          formAbono.idCanalPago,
        idMetodoPago:
          formAbono.idMetodoPago,
      };

      const ruta =
        editandoAbono !== null
          ? `/pagos/${detalle.idPago}/abonos/${editandoAbono}`
          : `/pagos/${detalle.idPago}/abonos`;

      const respuesta = await api<{
        pago: PagoDetalle;
        mensaje: string;
      }>(ruta, {
        method:
          editandoAbono !== null
            ? "PATCH"
            : "POST",
        body: JSON.stringify(cuerpo),
      });

      setDetalle(respuesta.pago);
      setEditandoAbono(null);
      setFormAbono(nuevoAbono());

      guardado = true;

      notificarExito(
        respuesta.mensaje ||
          "Abono guardado correctamente."
      );
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
    }

    if (guardado) {
      void cargar();
    }
  }

  

  function editarUnAbono(abono: Abono) {
    setEditandoAbono(abono.idAbono);

    setFormAbono({
      monto: abono.monto,
      fechaPago: fechaInputSV(
        abono.fechaPago
      ),
      idCanalPago:
        abono.idCanalPago,
      idMetodoPago:
        abono.idMetodoPago,
    });
  }

  
  async function eliminarAbono(id: number) {
    if (!detalle || procesando) return;

    setProcesando(true);

    let eliminado = false;

    try {
      const respuesta = await api<{
        pago: PagoDetalle;
        mensaje: string;
      }>(
        `/pagos/${detalle.idPago}/abonos/${id}`,
        {
          method: "DELETE",
        }
      );

      setDetalle(respuesta.pago);
      setEditandoAbono(null);
      setFormAbono(nuevoAbono());

      eliminado = true;

      notificarExito(
        respuesta.mensaje ||
          "Abono eliminado correctamente."
      );
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
      setConfirmacion(null);
    }

    if (eliminado) {
      void cargar();
    }
  }


  async function eliminarPagos(ids: number[]) {
    if (
      ids.length === 0 ||
      procesando
    ) {
      return;
    }

    setProcesando(true);

    let eliminado = false;

    try {
      const respuesta =
        ids.length === 1
          ? await api<{
              mensaje: string;
            }>(
              `/pagos/${ids[0]}`,
              {
                method: "DELETE",
              }
            )
          : await apiPost<{
              mensaje: string;
            }>(
              "/pagos/eliminar-multiple",
              { ids }
            );

      eliminado = true;

      notificarExito(
        respuesta.mensaje ||
          "Pago eliminado correctamente."
      );

      setSeleccionados([]);
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
      setConfirmacion(null);
    }

    if (eliminado) {
      void cargar();
    }
  }

  // =============================================
  // CONFIRMAR ELIMINACIÓN
  // =============================================

  async function confirmarEliminacion() {
    if (!confirmacion || procesando) {
      return;
    }

    if (confirmacion.tipo === "pago") {
      await eliminarPagos(
        confirmacion.ids
      );
    } else {
      await eliminarAbono(
        confirmacion.id
      );
    }
  }

 
  return (
    <div className="salvy-clients-prototype">
      {/* ENCABEZADO */}
      <header className="page-header">
        <h1 className="page-title">
          Gestión de Pagos
        </h1>
<div className="search-box-wrapper">
          <GlobalSearch />
        </div>
        <button
          type="button"
          className="btn btn-add"
          onClick={abrirNuevo}
          disabled={procesando}
        >
          + Nuevo pago
        </button>
      </header>

      {/* PANEL PRINCIPAL */}
      <section className="panel">
        {/* FILTROS */}
        <div className="toolbar">
          <div className="tabs">
            {[
              {
                value: "todos",
                label: "Todos",
              },
              {
                value: "pendientes",
                label: "Pendientes",
              },
              {
                value: "parciales",
                label: "Parciales",
              },
              {
                value: "recientes",
                label: "Más recientes",
              },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={`tab ${
                  filtro === item.value
                    ? "active"
                    : ""
                }`}
                onClick={() => {
                  setFiltro(item.value);
                  setPagina(1);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="toolbar-end">
            <input
              className="filter-input"
              type="search"
              placeholder="Buscar pago..."
              value={busqueda}
              onChange={(e) =>
                setBusqueda(e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setQ(busqueda.trim());
                  setPagina(1);
                }
              }}
            />
          </div>
        </div>

        {/* ACCIONES MÚLTIPLES */}
        {seleccionados.length > 0 && (
          <div className="salvy-bulk-actions">
            <span className="bulk-info">
              {seleccionados.length} seleccionado(s)
            </span>

            <div className="bulk-buttons">
              <button
                type="button"
                className="btn-bulk danger"
                disabled={procesando}
                onClick={() =>
                  setConfirmacion({
                    tipo: "pago",
                    ids: [...seleccionados],
                  })
                }
              >
                Eliminar seleccionados
              </button>
            </div>
          </div>
        )}

        {/* TABLA */}
        <DataTable<Pago>
          rows={listado?.datos ?? []}
          idKey="idPago"
          selected={seleccionados}
          onSelect={setSeleccionados}
          empty={
            cargando
              ? "Cargando pagos..."
              : "No hay pagos registrados."
          }
          columns={[
            {
              title: "Paquete",
              render: (p) => (
                <div className="cell-client">
                  <button
                    type="button"
                    className="cell-strong"
                    style={{
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      color: "#2563eb",
                      textAlign: "left",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      setPaqueteSeleccionado(
                        p.idPaquete
                      )
                    }
                  >
                    {p.codigoRastreo}
                  </button>

                  <div className="cell-sub">
                    {p.clienteNombre}
                  </div>
                </div>
              ),
            },
            {
              title: "Costos",
              render: (p) => (
                <div className="cell-origin">
                  <div className="cell-desc">
                    Servicio:{" "}
                    {dinero(p.costoServicio)}
                  </div>

                  <div className="cell-desc">
                    Compra:{" "}
                    {dinero(p.costoCompra)}
                  </div>

                  <strong className="cell-strong">
                    Total: {dinero(p.total)}
                  </strong>
                </div>
              ),
            },
            {
              title: "Cobrado",
              render: (p) => (
                <div className="cell-origin">
                  <strong
                    style={{
                      color: "#16a34a",
                    }}
                  >
                    {dinero(p.montoPagado)}
                  </strong>

                  <div className="cell-desc">
                    Último:{" "}
                    {p.ultimoAbonoMonto
                      ? dinero(p.ultimoAbonoMonto)
                      : "Sin abonos"}
                  </div>

                  <div className="cell-desc">
                    {p.ultimoPago
                      ? fechaHora(p.ultimoPago)
                      : "Sin fecha"}
                  </div>
                </div>
              ),
            },
            {
              title: "Canal y método",
              render: (p) => (
                <div className="cell-origin">
                  <div className="cell-desc">
                    {p.canal || "Por definir"}
                  </div>

                  <div className="cell-desc">
                    {p.metodo || "Por definir"}
                  </div>
                </div>
              ),
            },
            {
              title: "Estado",
              render: (p) => (
                <div className="cell-origin">
                  <span
                    className="salvy-status"
                    data-status={p.estadoPago}
                  >
                    {p.estadoPago}
                  </span>

                  {p.estadoPago !== "Pagado" && (
                    <div className="cell-desc">
                      Falta:{" "}
                      {dinero(p.saldoPendiente)}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: "Acciones",
              render: (p) => (
                <div className="actions c">
                  <button
                    type="button"
                    className="btn-sm outline"
                    disabled={procesando}
                    onClick={() =>
                      void abrirDetalle(p.idPago)
                    }
                  >
                    Abonos
                  </button>

                  <button
                    type="button"
                    className="btn-sm outline"
                    disabled={procesando}
                    onClick={() =>
                      void abrirEdicion(p.idPago)
                    }
                  >
                    Editar
                  </button>

                  <button
                    type="button"
                    className="btn-sm danger"
                    disabled={procesando}
                    onClick={() =>
                      setConfirmacion({
                        tipo: "pago",
                        ids: [p.idPago],
                      })
                    }
                  >
                    Eliminar
                  </button>
                </div>
              ),
            },
          ]}
        />

        {/* PAGINACIÓN */}
        <div className="list-foot">
          <span className="list-info">
            Mostrando{" "}
            {listado?.datos.length ?? 0} de{" "}
            {listado?.paginacion.total ?? 0} pagos
          </span>

          <div className="pager">
            <button
              type="button"
              className="page-btn"
              disabled={pagina <= 1}
              onClick={() =>
                setPagina((actual) =>
                  Math.max(1, actual - 1)
                )
              }
            >
              Anterior
            </button>

            <span className="page-info">
              Página {pagina} de{" "}
              {listado?.paginacion.totalPaginas ?? 1}
            </span>

            <button
              type="button"
              className="page-btn"
              disabled={
                pagina >=
                (listado?.paginacion.totalPaginas ?? 1)
              }
              onClick={() =>
                setPagina((actual) => actual + 1)
              }
            >
              Siguiente
            </button>
          </div>
        </div>
      </section>

    

      {mostrarFormulario && (
        <div className="modal-overlay show">
          <div
            className="modal wide"
            role="dialog"
            aria-modal="true"
          >
            <h2>
              {editando
                ? "Modificar pago"
                : "Nuevo Pago"}
            </h2>

            <form onSubmit={guardarPago}>
              {editando ? (
                <div className="mf">
                  <label>Paquete</label>

                  <input
                    disabled
                    readOnly
                    value={
                      `#${editando.idPaquete}: ` +
                      editando.codigoRastreo
                    }
                  />
                </div>
              ) : (
                <div className="m-row">
                  <div className="mf">
                    <label htmlFor="buscar-paquete">
                      Buscar paquete
                    </label>

                    <input
                      id="buscar-paquete"
                      type="search"
                      placeholder="Código, cliente..."
                      value={busquedaPaquete}
                      onChange={(e) =>
                        setBusquedaPaquete(
                          e.target.value
                        )
                      }
                    />
                  </div>

                  <div className="mf">
                    <label htmlFor="seleccionar-paquete">
                      Seleccionar paquete *
                    </label>

                    <select
                      id="seleccionar-paquete"
                      required
                      value={form.idPaquete}
                      onChange={(e) =>
                        setForm((actual) => ({
                          ...actual,
                          idPaquete: Number(
                            e.target.value
                          ),
                        }))
                      }
                    >
                      <option value={0}>
                        Seleccionar paquete
                      </option>

                      {opciones.map((p) => (
                        <option
                          key={p.idPaquete}
                          value={p.idPaquete}
                          disabled={p.tienePago}
                        >
                          {p.codigoRastreo}
                          {" · "}
                          {p.clienteNombre}
                          {p.tienePago
                            ? " (ya tiene pago)"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="m-row">
                <div className="mf">
                  <label htmlFor="costo-servicio">
                    Costo de servicio ($) *
                  </label>

                  <input
                    id="costo-servicio"
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.costoServicio}
                    onChange={(e) =>
                      setForm((actual) => ({
                        ...actual,
                        costoServicio:
                          e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="mf">
                  <label htmlFor="costo-compra">
                    Costo de compra ($)
                  </label>

                  <input
                    id="costo-compra"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.costoCompra}
                    onChange={(e) =>
                      setForm((actual) => ({
                        ...actual,
                        costoCompra:
                          e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {/* RESUMEN DEL TOTAL */}
              <div
                style={{
                  background: "#2b2f38",
                  padding: "14px",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "15px",
                }}
              >
                <span
                  style={{
                    color: "#9aa5b8",
                    fontSize: "13px",
                  }}
                >
                  Total estimado:
                </span>

                <strong
                  style={{
                    color: "#fff",
                    fontSize: "18px",
                  }}
                >
                  {totalVista === null
                    ? "—"
                    : centavosADolares(
                        totalVista
                      )}
                </strong>
              </div>

              {!editando && (
                <div className="m-row">
                  <div className="mf">
                    <label htmlFor="primer-abono">
                      Primer abono ($)
                    </label>

                    <input
                      id="primer-abono"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.importeCancelado}
                      onChange={(e) =>
                        setForm((actual) => ({
                          ...actual,
                          importeCancelado:
                            e.target.value,
                        }))
                      }
                    />
                  </div>

                  {(aCentavos(
                    form.importeCancelado
                  ) ?? 0) > 0 && (
                    <div className="mf">
                      <label htmlFor="fecha-primer-abono">
                        Fecha del abono
                      </label>

                      <input
                        id="fecha-primer-abono"
                        type="datetime-local"
                        required
                        value={form.fechaPago}
                        onChange={(e) =>
                          setForm((actual) => ({
                            ...actual,
                            fechaPago:
                              e.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {(!editando ||
                editando.abonos.length === 0) && (
                <div className="m-row">
                  <div className="mf">
                    <label htmlFor="canal-pago">
                      Canal de pago
                    </label>

                    <select
                      id="canal-pago"
                      value={form.idCanalPago}
                      onChange={(e) =>
                        setForm((actual) => ({
                          ...actual,
                          idCanalPago: Number(
                            e.target.value
                          ),
                        }))
                      }
                    >
                      <option value={0}>
                        Sin seleccionar
                      </option>

                      {canales.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                        >
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mf">
                    <label htmlFor="metodo-pago">
                      Método de pago
                    </label>

                    <select
                      id="metodo-pago"
                      value={form.idMetodoPago}
                      onChange={(e) =>
                        setForm((actual) => ({
                          ...actual,
                          idMetodoPago: Number(
                            e.target.value
                          ),
                        }))
                      }
                    >
                      <option value={0}>
                        Sin seleccionar
                      </option>

                      {metodos.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                        >
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="m-actions">
                <button
                  type="button"
                  className="mbtn cancel"
                  disabled={procesando}
                  onClick={() =>
                    setMostrarFormulario(false)
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="mbtn ok"
                  disabled={procesando}
                >
                  {procesando
                    ? "Guardando..."
                    : "Guardar pago"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* MODAL DE ABONOS */}
      {/* ===================================== */}

      {detalle && (
        <div className="modal-overlay show">
          <div
            className="modal wide"
            role="dialog"
            aria-modal="true"
          >
            <h2>
              Abonos · {detalle.codigoRastreo}
            </h2>

            {/* RESUMEN */}
            <div
              className="salvy-payment-summary"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(3, minmax(0, 1fr))",
                gap: "12px",
                margin: "20px 0",
              }}
            >
              {[
                {
                  titulo: "Total",
                  valor: dinero(detalle.total),
                  color: "#fff",
                },
                {
                  titulo: "Cobrado",
                  valor: dinero(
                    detalle.montoPagado
                  ),
                  color: "#34d399",
                },
                {
                  titulo: "Saldo",
                  valor: dinero(
                    detalle.saldoPendiente
                  ),
                  color: "#fca5a5",
                },
              ].map((item) => (
                <div
                  key={item.titulo}
                  style={{
                    background: "#2b2f38",
                    padding: "14px",
                    borderRadius: "8px",
                    textAlign: "center",
                  }}
                >
                  <small
                    style={{
                      display: "block",
                      color: "#9aa5b8",
                      marginBottom: 6,
                    }}
                  >
                    {item.titulo}
                  </small>

                  <strong
                    style={{
                      color: item.color,
                      fontSize: "16px",
                    }}
                  >
                    {item.valor}
                  </strong>
                </div>
              ))}
            </div>

            {/* HISTORIAL */}
            <h3
              style={{
                fontSize: "16px",
                color: "#fff",
                marginBottom: 12,
              }}
            >
              Historial de abonos
            </h3>

            {detalle.abonos.length === 0 ? (
              <p
                style={{
                  color: "#9aa5b8",
                  fontSize: "13px",
                }}
              >
                No hay abonos registrados.
              </p>
            ) : (
              <div
                style={{
                  display: "grid",
                  gap: "10px",
                  marginBottom: "24px",
                }}
              >
                {detalle.abonos.map((abono) => (
                  <div
                    key={abono.idAbono}
                    style={{
                      background: "#2b2f38",
                      padding: "14px",
                      borderRadius: "8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        gap: "12px",
                        marginBottom: 6,
                      }}
                    >
                      <strong
                        style={{
                          color: "#34d399",
                        }}
                      >
                        {dinero(abono.monto)}
                      </strong>

                      <span
                        style={{
                          color: "#9aa5b8",
                          fontSize: 12,
                        }}
                      >
                        {fechaHora(
                          abono.fechaPago
                        )}
                      </span>
                    </div>

                    <div
                      style={{
                        color: "#b6bfce",
                        fontSize: "12px",
                        marginBottom: "10px",
                      }}
                    >
                      {abono.canal}
                      {" · "}
                      {abono.metodo}
                      {" · "}
                      Registrado por:{" "}
                      {abono.registradoPor ??
                        "Sistema"}
                    </div>

                    <div className="actions">
                      <button
                        type="button"
                        className="btn-sm outline"
                        disabled={procesando}
                        onClick={() =>
                          editarUnAbono(abono)
                        }
                      >
                        Corregir
                      </button>

                      <button
                        type="button"
                        className="btn-sm danger"
                        disabled={procesando}
                        onClick={() =>
                          setConfirmacion({
                            tipo: "abono",
                            id: abono.idAbono,
                          })
                        }
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* NUEVO ABONO / CORRECCIÓN */}
            <h3
              style={{
                fontSize: "16px",
                color: "#fff",
                marginBottom: 12,
              }}
            >
              {editandoAbono !== null
                ? "Corregir abono"
                : "Registrar nuevo abono"}
            </h3>

            <form onSubmit={guardarAbono}>
              <div className="m-row">
                <div className="mf">
                  <label htmlFor="monto-abono">
                    Monto ($) *
                  </label>

                  <input
                    id="monto-abono"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={formAbono.monto}
                    onChange={(e) =>
                      setFormAbono((actual) => ({
                        ...actual,
                        monto: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="mf">
                  <label htmlFor="fecha-abono">
                    Fecha y hora *
                  </label>

                  <input
                    id="fecha-abono"
                    type="datetime-local"
                    required
                    value={formAbono.fechaPago}
                    onChange={(e) =>
                      setFormAbono((actual) => ({
                        ...actual,
                        fechaPago: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="m-row">
                <div className="mf">
                  <label htmlFor="canal-abono">
                    Canal
                  </label>

                  <select
                    id="canal-abono"
                    required
                    value={formAbono.idCanalPago}
                    onChange={(e) =>
                      setFormAbono((actual) => ({
                        ...actual,
                        idCanalPago: Number(
                          e.target.value
                        ),
                      }))
                    }
                  >
                    <option value={0}>
                      Seleccionar
                    </option>

                    {canales
                      .filter(
                        (c) =>
                          c.nombre !==
                          "Por definir"
                      )
                      .map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                        >
                          {c.nombre}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="mf">
                  <label htmlFor="metodo-abono">
                    Método
                  </label>

                  <select
                    id="metodo-abono"
                    required
                    value={formAbono.idMetodoPago}
                    onChange={(e) =>
                      setFormAbono((actual) => ({
                        ...actual,
                        idMetodoPago: Number(
                          e.target.value
                        ),
                      }))
                    }
                  >
                    <option value={0}>
                      Seleccionar
                    </option>

                    {metodos
                      .filter(
                        (m) =>
                          m.nombre !==
                          "Por definir"
                      )
                      .map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                        >
                          {m.nombre}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="m-actions">
                {editandoAbono !== null && (
                  <button
                    type="button"
                    className="mbtn slate"
                    disabled={procesando}
                    onClick={() => {
                      setEditandoAbono(null);
                      setFormAbono(
                        nuevoAbono()
                      );
                    }}
                  >
                    Cancelar edición
                  </button>
                )}

                <button
                  type="button"
                  className="mbtn slate"
                  disabled={procesando}
                  onClick={() =>
                    setDetalle(null)
                  }
                >
                  Cerrar
                </button>

                <button
                  type="submit"
                  className="mbtn ok"
                  disabled={
                    procesando ||
                    (editandoAbono === null &&
                      detalle.estadoPago ===
                        "Pagado")
                  }
                >
                  {procesando
                    ? "Guardando..."
                    : editandoAbono !== null
                      ? "Guardar corrección"
                      : "Registrar abono"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* CONFIRMACIÓN DE ELIMINACIÓN */}
      {/* ===================================== */}

      {confirmacion && (
        <div className="modal-overlay show">
          <div
            className="modal sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmar-eliminar-pago"
          >
            <h2 id="confirmar-eliminar-pago">
              Confirmar eliminación
            </h2>

            <p>
              {confirmacion.tipo === "pago"
                ? `¿Eliminar ${
                    confirmacion.ids.length
                  } pago(s) y todos sus abonos?`
                : "¿Eliminar este abono?"}
            </p>

            <div
              className="m-actions"
              style={{
                justifyContent: "center",
              }}
            >
              <button
                type="button"
                className="mbtn slate"
                disabled={procesando}
                onClick={() =>
                  setConfirmacion(null)
                }
              >
                Cancelar
              </button>

              <button
                type="button"
                className="mbtn cancel"
                disabled={procesando}
                onClick={() =>
                  void confirmarEliminacion()
                }
              >
                {procesando
                  ? "Eliminando..."
                  : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETALLE DE PAQUETE */}
      <PaqueteDetalleModal
        idPaquete={paqueteSeleccionado}
        onClose={() =>
          setPaqueteSeleccionado(null)
        }
      />

      {/* NOTIFICACIONES */}
      <Notice
        notice={aviso.notice}
        onDismiss={aviso.clear}
      />
    </div>
  );
}

// =============================================
// EXPORTACIÓN
// =============================================

export default function PagosPage() {
  return (
    <Suspense
      fallback={
        <p>Cargando pagos...</p>
      }
    >
      <PagosContenido />
    </Suspense>
  );
}
