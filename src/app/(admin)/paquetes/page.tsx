
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { Search, Check, ChevronDown, X } from "lucide-react";
import { api, apiPost } from "@/lib/api";
import { dinero, fechaHora } from "@/lib/formatters";
import DataTable from "@/components/ui/DataTable";
import { Notice, useNotice } from "@/components/ui/Notice";
import GlobalSearch from "@/components/layout/GlobalSearch";



type Catalogo = {
  id: number;
  nombre: string;
};

type Catalogos = {
  estadosPaquete: Catalogo[];
  metodosEntrega: Catalogo[];
};

type Cliente = {
  idCliente: number;
  nombre: string;
  telefono: string;
  correo: string;
  direccion: string;
};

type ViajeOpcion = {
  idViaje: number;
  codigoViaje: string;
  ruta: string;
  fechaSalida: string;
  fechaLlegada: string;
};

type Paquete = {
  idPaquete: number;
  codigoRastreo: string;
  idCliente: number;
  clienteNombre: string;
  clienteTelefono: string;
  clienteCorreo: string;
  tiendaProcedencia: string;
  descripcion: string | null;
  observaciones: string | null;
  pesoLibras: string;
  idMetodoEntrega: number;
  metodoEntrega: string;
  lugarEntrega: string | null;
  fechaHoraRecepcion: string;
  idEstado: number;
  estado: string;
  idViaje: number | null;
  codigoViaje: string | null;
  precioTotal: string | null;
};

type Historial = {
  estado: string;
  fechaCambio: string;
  usuario: string | null;
};

type DetallePaquete = Paquete & {
  historial: Historial[];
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

type Formulario = {
  idCliente: number;
  idEstadoInicial: number;
  idMetodoEntrega: number;
  idViaje: number | null;
  tiendaProcedencia: string;
  pesoLibras: string;
  descripcion: string;
  lugarEntrega: string;
  observaciones: string;
};

const formularioVacio: Formulario = {
  idCliente: 0,
  idEstadoInicial: 0,
  idMetodoEntrega: 0,
  idViaje: null,
  tiendaProcedencia: "",
  pesoLibras: "",
  descripcion: "",
  lugarEntrega: "",
  observaciones: "",
};

const SECUENCIA_ESTADOS = [
  "Recibido",
  "En tránsito",
  "En aduana",
  "Listo para entregar",
  "Entregado",
] as const;

function normalizarEstado(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function obtenerIndiceEstado(estado: string): number {
  const normalizado = normalizarEstado(estado);

  return SECUENCIA_ESTADOS.findIndex(
    (item) => normalizarEstado(item) === normalizado
  );
}

function obtenerSecuencia(
  estadoActual: string,
  historial: Historial[]
) {
  const indiceActual = obtenerIndiceEstado(estadoActual);

  return SECUENCIA_ESTADOS.map((estado, indice) => {
    const registros = historial
      .filter(
        (registro) =>
          normalizarEstado(registro.estado) ===
          normalizarEstado(estado)
      )
      .sort(
        (a, b) =>
          new Date(a.fechaCambio).getTime() -
          new Date(b.fechaCambio).getTime()
      );

    const registro = registros[0] ?? null;

    const completado =
      indiceActual >= 0 && indice < indiceActual;

    const actual =
      indiceActual >= 0 && indice === indiceActual;

    return {
      estado,
      completado,
      actual,
      pendiente:
        indiceActual >= 0 && indice > indiceActual,
      fecha:
        indiceActual >= 0 && indice <= indiceActual
          ? registro?.fechaCambio ?? null
          : null,
      usuario:
        indiceActual >= 0 && indice <= indiceActual
          ? registro?.usuario ?? null
          : null,
    };
  });
}


function PaquetesContenido() {
  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  const [resultado, setResultado] =
    useState<Paginado<Paquete> | null>(null);

  const [catalogos, setCatalogos] =
    useState<Catalogos | null>(null);

  const [viajes, setViajes] =
    useState<ViajeOpcion[]>([]);

  const [clientes, setClientes] =
    useState<Cliente[]>([]);

  // Buscador de clientes
  const [buscarCliente, setBuscarCliente] = useState("");
  const [clienteSeleccionado, setClienteSeleccionado] =
    useState<Cliente | null>(null);

  const [listaClientesAbierta, setListaClientesAbierta] =
    useState(false);

  const [buscandoClientes, setBuscandoClientes] =
    useState(false);

  const buscadorRef = useRef<HTMLDivElement>(null);
  const campoClienteRef = useRef<HTMLInputElement>(null);

  // Selección y operaciones múltiples
  const [seleccionados, setSeleccionados] =
    useState<number[]>([]);

  const [estadoDestino, setEstadoDestino] =
    useState(0);

  const [modalEstadoAbierto, setModalEstadoAbierto] =
    useState(false);

  const [eliminando, setEliminando] =
    useState<number[] | null>(null);

  // Formulario
  const [form, setForm] =
    useState<Formulario>({ ...formularioVacio });

  const [editando, setEditando] =
    useState<Paquete | null>(null);

  const [modalAbierto, setModalAbierto] =
    useState(false);

  // Detalle
  const [detalle, setDetalle] =
    useState<DetallePaquete | null>(null);

  // Carga
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesando, setProcesando] = useState(false);

  // Filtros
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [pagina, setPagina] = useState(1);
  const [filtroTexto, setFiltroTexto] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);

    try {
      const parametros = new URLSearchParams({
        pagina: String(pagina),
        q,
        filtro,
      });

      const respuesta = await api<Paginado<Paquete>>(
        `/paquetes?${parametros.toString()}`
      );

      setResultado(respuesta);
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

    async function cargarOpciones() {
      try {
        const [cats, listaViajes] = await Promise.all([
          api<Catalogos>("/catalogos"),
          api<{ datos: ViajeOpcion[] }>("/viajes/opciones"),
        ]);

        if (!activo) return;

        setCatalogos(cats);
        setViajes(listaViajes.datos ?? []);
      } catch (error) {
        if (activo) {
          notificarError(error);
        }
      }
    }

    void cargarOpciones();

    return () => {
      activo = false;
    };
  }, [notificarError]);

 
  useEffect(() => {
    if (!modalAbierto || !listaClientesAbierta) {
      return;
    }

    let activo = true;
    const controlador = new AbortController();

    setBuscandoClientes(true);

    const temporizador = window.setTimeout(async () => {
      try {
        const parametros = new URLSearchParams({
          pagina: "1",
          q: buscarCliente.trim(),
        });

        const respuesta = await api<Paginado<Cliente>>(
          `/clientes?${parametros.toString()}`,
          { signal: controlador.signal }
        );

        if (activo && !controlador.signal.aborted) {
          setClientes(respuesta.datos ?? []);
        }
      } catch (error) {
        if (activo && !controlador.signal.aborted) {
          notificarError(error);
        }
      } finally {
        if (activo && !controlador.signal.aborted) {
          setBuscandoClientes(false);
        }
      }
    }, 250);

    return () => {
      activo = false;
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [
    buscarCliente,
    modalAbierto,
    listaClientesAbierta,
    notificarError,
  ]);

  
  useEffect(() => {
    if (!listaClientesAbierta) return;

    function cerrarAlPulsarFuera(evento: MouseEvent) {
      if (
        buscadorRef.current &&
        !buscadorRef.current.contains(
          evento.target as Node
        )
      ) {
        setListaClientesAbierta(false);
      }
    }

    document.addEventListener(
      "mousedown",
      cerrarAlPulsarFuera
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        cerrarAlPulsarFuera
      );
    };
  }, [listaClientesAbierta]);

  
  function seleccionarCliente(cliente: Cliente) {
    setClienteSeleccionado(cliente);
    setBuscarCliente(cliente.nombre);
    setListaClientesAbierta(false);

    setForm((actual) => ({
      ...actual,
      idCliente: cliente.idCliente,
      lugarEntrega:
        actual.lugarEntrega.trim() ||
        cliente.direccion ||
        "",
    }));
  }

  function escribirCliente(texto: string) {
    setBuscarCliente(texto);
    setListaClientesAbierta(true);
    setClienteSeleccionado(null);
    setClientes([]);

    setForm((actual) => ({
      ...actual,
      idCliente: 0,
    }));
  }

  
  function nuevo() {
    if (guardando || procesando) return;

    setEditando(null);
    setForm({ ...formularioVacio });
    setBuscarCliente("");
    setClienteSeleccionado(null);
    setClientes([]);
    setListaClientesAbierta(false);
    setModalAbierto(true);
  }

 
  async function editar(paquete: Paquete) {
    if (guardando || procesando) return;

    try {
      const [respuesta, opciones] = await Promise.all([
        api<{ paquete: DetallePaquete }>(
          `/paquetes/${paquete.idPaquete}`
        ),
        api<Paginado<Cliente>>(
          `/clientes?pagina=1&q=${encodeURIComponent(
            paquete.clienteCorreo
          )}`
        ),
      ]);

      const p = respuesta.paquete;

      const cliente = opciones.datos.find(
        (item) => item.idCliente === p.idCliente
      );

      setClienteSeleccionado(
        cliente ?? {
          idCliente: p.idCliente,
          nombre: p.clienteNombre,
          telefono: p.clienteTelefono,
          correo: p.clienteCorreo,
          direccion: p.lugarEntrega ?? "",
        }
      );

      setBuscarCliente(p.clienteNombre);
      setClientes(cliente ? [cliente] : []);
      setListaClientesAbierta(false);
      setEditando(p);

      setForm({
        idCliente: p.idCliente,
        idEstadoInicial: p.idEstado,
        idMetodoEntrega: p.idMetodoEntrega,
        idViaje: p.idViaje,
        tiendaProcedencia: p.tiendaProcedencia,
        pesoLibras: p.pesoLibras,
        descripcion: p.descripcion ?? "",
        lugarEntrega: p.lugarEntrega ?? "",
        observaciones: p.observaciones ?? "",
      });

      setModalAbierto(true);
    } catch (error) {
      notificarError(error);
    }
  }

 
  async function verDetalle(paquete: Paquete) {
    try {
      const respuesta = await api<{
        paquete: DetallePaquete;
      }>(`/paquetes/${paquete.idPaquete}`);

      setDetalle(respuesta.paquete);
    } catch (error) {
      notificarError(error);
    }
  }

  function cerrarFormulario() {
    if (guardando) return;

    setModalAbierto(false);
    setListaClientesAbierta(false);
    setClienteSeleccionado(null);
    setBuscarCliente("");
    setEditando(null);
  }

  async function guardar(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (guardando || procesando) return;

    if (!form.idCliente || !form.idMetodoEntrega) {
      notificarError(
        new Error(
          "Selecciona un cliente y un método de entrega."
        )
      );
      return;
    }

    if (!editando && !form.idEstadoInicial) {
      notificarError(
        new Error("Selecciona el estado inicial.")
      );
      return;
    }

    if (
      !form.tiendaProcedencia.trim() ||
      form.tiendaProcedencia.trim().length < 2
    ) {
      notificarError(
        new Error("Ingresa la tienda de procedencia.")
      );
      return;
    }

    const peso = Number(form.pesoLibras);

    if (
      !Number.isFinite(peso) ||
      peso < 0.01 ||
      peso > 100000 ||
      !/^\d+(\.\d{1,2})?$/.test(form.pesoLibras)
    ) {
      notificarError(
        new Error(
          "El peso debe ser positivo y tener máximo 2 decimales."
        )
      );
      return;
    }

    setGuardando(true);

    let guardado = false;

    try {
      const datos = {
        idCliente: form.idCliente,
        idMetodoEntrega: form.idMetodoEntrega,
        idViaje: form.idViaje,
        tiendaProcedencia:
          form.tiendaProcedencia.trim(),
        pesoLibras: peso,
        descripcion: form.descripcion,
        observaciones: form.observaciones,
        lugarEntrega: form.lugarEntrega,
      };

      const cuerpo = editando
        ? datos
        : {
            ...datos,
            idEstadoInicial: form.idEstadoInicial,
          };

      const respuesta = await api<{
        mensaje: string;
      }>(
        editando
          ? `/paquetes/${editando.idPaquete}`
          : "/paquetes",
        {
          method: editando ? "PATCH" : "POST",
          body: JSON.stringify(cuerpo),
        }
      );

      notificarExito(
        respuesta.mensaje ||
          "Paquete guardado correctamente."
      );

      guardado = true;
      setModalAbierto(false);
      setListaClientesAbierta(false);
      setEditando(null);
    } catch (error) {
      notificarError(error);
    } finally {
      setGuardando(false);
    }

    if (guardado) {
      void cargar();
    }
  }

  
  async function confirmarCambioEstado() {
    if (
      !seleccionados.length ||
      !estadoDestino ||
      procesando
    ) {
      return;
    }

    setProcesando(true);

    let actualizado = false;

    try {
      const respuesta = await apiPost<{
        mensaje: string;
      }>("/paquetes/cambiar-estado", {
        ids: seleccionados,
        idEstado: estadoDestino,
      });

      notificarExito(
        respuesta.mensaje ||
          "Estados actualizados correctamente."
      );

      setModalEstadoAbierto(false);
      setEstadoDestino(0);
      actualizado = true;
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
    }

    if (actualizado) {
      void cargar();
    }
  }

  
  async function confirmarEliminar() {
    if (!eliminando?.length || procesando) return;

    setProcesando(true);

    let eliminado = false;

    try {
      const respuesta =
        eliminando.length === 1
          ? await api<{ mensaje: string }>(
              `/paquetes/${eliminando[0]}`,
              { method: "DELETE" }
            )
          : await apiPost<{ mensaje: string }>(
              "/paquetes/eliminar-multiple",
              { ids: eliminando }
            );

      notificarExito(
        respuesta.mensaje ||
          "Paquetes eliminados correctamente."
      );

      eliminado = true;
      setEliminando(null);
    } catch (error) {
      notificarError(error);
    } finally {
      setProcesando(false);
    }

    if (eliminado) {
      void cargar();
    }
  }

 
  return (
    <div className="salvy-packages-prototype">
      <header className="page-header">
        <h1 className="page-title">
          Gestión Paquetes
        </h1>

        <div className="search-box-wrapper">
          <GlobalSearch />
        </div>

        <button
          type="button"
          className="btn btn-add"
          onClick={nuevo}
          disabled={guardando || procesando}
        >
          + Agregar Paquete
        </button>
      </header>

      {/* PANEL Y FILTROS */}
      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            {[
              {
                value: "todos",
                label: "Todos los Paquetes",
              },
              {
                value: "recientes",
                label: "Más Recientes",
              },
              {
                value: "listos",
                label: "Listos para Entregar",
              },
              {
                value: "en_transito",
                label: "En tránsito",
              },
              {
                value: "sin_pago",
                label: "Sin pago",
              },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={`tab ${
                  filtro === item.value ? "active" : ""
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
              placeholder="Buscar por código"
              value={filtroTexto}
              onChange={(evento) =>
                setFiltroTexto(evento.target.value)
              }
              onKeyDown={(evento) => {
                if (evento.key === "Enter") {
                  setQ(filtroTexto.trim());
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
                className="btn-bulk outline"
                disabled={procesando}
                onClick={() =>
                  setModalEstadoAbierto(true)
                }
              >
                Cambiar estado
              </button>

              <button
                type="button"
                className="btn-bulk danger"
                disabled={procesando}
                onClick={() =>
                  setEliminando([...seleccionados])
                }
              >
                Eliminar seleccionados
              </button>
            </div>
          </div>
        )}

        {/* TABLA */}
        <DataTable<Paquete>
          rows={resultado?.datos ?? []}
          idKey="idPaquete"
          selected={seleccionados}
          onSelect={setSeleccionados}
          empty={
            cargando
              ? "Cargando..."
              : "No hay paquetes."
          }
          columns={[
            {
              title: "Código",
              render: (p) => (
                <button
                  type="button"
                  className="salvy-link-button"
                  onClick={() =>
                    void verDetalle(p)
                  }
                >
                  {p.codigoRastreo}
                </button>
              ),
            },
            {
              title: "Cliente",
              render: (p) => (
                <div className="cell-client">
                  <strong className="cell-strong">
                    {p.clienteNombre}
                  </strong>

                  <div className="cell-sub">
                    {p.clienteTelefono}
                  </div>

                  <div className="cell-sub">
                    {p.clienteCorreo}
                  </div>
                </div>
              ),
            },
            {
              title: "Origen y descripción",
              render: (p) => (
                <div className="cell-origin">
                  <div className="cell-origin-head">
                    <strong>
                      {p.tiendaProcedencia}
                    </strong>

                    <span className="cell-tag">
                      {p.pesoLibras} lb |{" "}
                      {dinero(p.precioTotal)}
                    </span>
                  </div>

                  <p className="cell-desc">
                    {p.descripcion ||
                      "Sin descripción"}
                  </p>

                  {p.codigoViaje && (
                    <span className="cell-tag block">
                      Código de Viaje:{" "}
                      {p.codigoViaje}
                    </span>
                  )}
                </div>
              ),
            },
            {
              title: "Estado",
              render: (p) => (
                <span
                  className="salvy-status"
                  data-status={p.estado}
                >
                  {p.estado}
                </span>
              ),
            },
            {
              title: "Acciones",
              render: (p) => (
                <div className="actions c">
                  <button
                    type="button"
                    className="btn-sm outline"
                    disabled={guardando || procesando}
                    onClick={() =>
                      void editar(p)
                    }
                  >
                    Modificar
                  </button>

                  <button
                    type="button"
                    className="btn-sm danger"
                    disabled={procesando}
                    onClick={() =>
                      setEliminando([p.idPaquete])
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
            {resultado?.datos.length ?? 0} de{" "}
            {resultado?.paginacion.total ?? 0} paquetes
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
              {resultado?.paginacion.totalPaginas ?? 1}
            </span>

            <button
              type="button"
              className="page-btn"
              disabled={
                pagina >=
                (resultado?.paginacion.totalPaginas ?? 1)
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

      {/* =============================================
          MODAL: CAMBIAR ESTADO
          ============================================= */}
      {modalEstadoAbierto && (
        <div className="modal-overlay show">
          <section
            className="modal sm"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="m-icon"
              style={{
                background: "#2b2f38",
                color: "#9aa5b8",
              }}
            >
              ?
            </div>

            <h2>¿Cambiar estados?</h2>

            <p>
              Esta acción cambiará el estado de{" "}
              <strong>
                {seleccionados.length} registro(s)
              </strong>
              .
            </p>

            <div
              className="mf"
              style={{
                marginTop: 18,
                textAlign: "left",
              }}
            >
              <select
                value={estadoDestino}
                onChange={(evento) =>
                  setEstadoDestino(
                    Number(evento.target.value)
                  )
                }
              >
                <option value={0} disabled>
                  Seleccionar estado
                </option>

                {catalogos?.estadosPaquete.map(
                  (estado) => (
                    <option
                      key={estado.id}
                      value={estado.id}
                    >
                      {estado.nombre}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="m-actions">
              <button
                type="button"
                className="mbtn slate"
                disabled={procesando}
                onClick={() =>
                  setModalEstadoAbierto(false)
                }
              >
                Cancelar
              </button>

              <button
                type="button"
                className="mbtn green"
                disabled={
                  !estadoDestino || procesando
                }
                onClick={() =>
                  void confirmarCambioEstado()
                }
              >
                {procesando
                  ? "Guardando..."
                  : "Sí, cambiar estados"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =============================================
          MODAL: ELIMINACIÓN
          ============================================= */}
      {eliminando && (
        <div className="modal-overlay show">
          <section
            className="modal sm"
            role="alertdialog"
            aria-modal="true"
          >
            <div
              className="m-icon"
              style={{
                background: "#4b1820",
                color: "#fca5a5",
              }}
            >
              !
            </div>

            <h2>Confirmar eliminación</h2>

            <p>
              ¿Eliminar {eliminando.length} paquete(s)?
              Esta acción no se puede deshacer.
            </p>

            <div className="m-actions">
              <button
                type="button"
                className="mbtn cancel"
                disabled={procesando}
                onClick={() =>
                  setEliminando(null)
                }
              >
                Cancelar
              </button>

              <button
                type="button"
                className="mbtn ok"
                disabled={procesando}
                onClick={() =>
                  void confirmarEliminar()
                }
              >
                {procesando
                  ? "Eliminando..."
                  : "Confirmar eliminación"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =============================================
          MODAL: NUEVO / MODIFICAR PAQUETE
          ============================================= */}
      {modalAbierto && (
        <div className="modal-overlay show">
          <section
            className="modal wide sbx-package-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sbx-package-modal-title"
          >
            <h2 id="sbx-package-modal-title">
              {editando
                ? "Modificar paquete"
                : "Nuevo Paquete"}
            </h2>

            <form
              className="sbx-package-form"
              onSubmit={guardar}
            >
              {/* CLIENTE */}
              <div className="mf sbx-package-client-field">
                <label htmlFor="sbx-buscar-cliente">
                  Cliente Consignatario *
                </label>

                <div
                  className="sbx-client-combobox"
                  ref={buscadorRef}
                >
                  <div className="sbx-client-input-wrap">
                    <Search
                      size={19}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />

                    <input
                      ref={campoClienteRef}
                      id="sbx-buscar-cliente"
                      type="search"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={listaClientesAbierta}
                      aria-controls="sbx-lista-clientes"
                      autoComplete="off"
                      value={buscarCliente}
                      disabled={guardando}
                      placeholder="Buscar y seleccionar un cliente"
                      onFocus={() =>
                        setListaClientesAbierta(true)
                      }
                      onChange={(evento) =>
                        escribirCliente(
                          evento.target.value
                        )
                      }
                      onKeyDown={(evento) => {
                        if (evento.key === "Escape") {
                          setListaClientesAbierta(false);
                        }

                        if (
                          evento.key === "Enter" &&
                          listaClientesAbierta &&
                          clientes.length > 0 &&
                          !buscandoClientes
                        ) {
                          evento.preventDefault();
                          seleccionarCliente(clientes[0]);
                        }
                      }}
                    />

                    <button
                      type="button"
                      className="sbx-client-toggle"
                      aria-label="Mostrar clientes"
                      disabled={guardando}
                      onClick={() => {
                        if (listaClientesAbierta) {
                          setListaClientesAbierta(false);
                        } else {
                          setListaClientesAbierta(true);
                          campoClienteRef.current?.focus();
                        }
                      }}
                    >
                      <ChevronDown size={18} />
                    </button>
                  </div>

                  {listaClientesAbierta && (
                    <div
                      className="sbx-client-options"
                      id="sbx-lista-clientes"
                      role="listbox"
                    >
                      {buscandoClientes ? (
                        <p className="sbx-client-empty">
                          Buscando clientes...
                        </p>
                      ) : clientes.length === 0 ? (
                        <p className="sbx-client-empty">
                          No se encontraron clientes.
                        </p>
                      ) : (
                        clientes.map((cliente) => (
                          <button
                            key={cliente.idCliente}
                            type="button"
                            role="option"
                            aria-selected={
                              form.idCliente ===
                              cliente.idCliente
                            }
                            className="sbx-client-option"
                            onClick={() =>
                              seleccionarCliente(cliente)
                            }
                          >
                            <span className="sbx-client-option-info">
                              <strong>
                                {cliente.nombre}
                              </strong>

                              <small>
                                {cliente.telefono ||
                                  "Sin teléfono"}
                                {cliente.correo
                                  ? ` · ${cliente.correo}`
                                  : ""}
                              </small>
                            </span>

                            {form.idCliente ===
                              cliente.idCliente && (
                              <Check
                                size={18}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {clienteSeleccionado && (
                  <small className="sbx-client-selected">
                    <Check size={14} />
                    Cliente seleccionado:{" "}
                    {clienteSeleccionado.nombre}
                  </small>
                )}
              </div>

              {/* TIENDA Y PESO */}
              <div className="sbx-package-form-row">
                <div className="mf">
                  <label htmlFor="sbx-tienda">
                    Tienda Procedencia / Encomienda *
                  </label>

                  <input
                    id="sbx-tienda"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="Ej: Amazon, SHEIN, Encomienda"
                    value={form.tiendaProcedencia}
                    disabled={guardando}
                    onChange={(evento) =>
                      setForm((actual) => ({
                        ...actual,
                        tiendaProcedencia:
                          evento.target.value,
                      }))
                    }
                  />
                </div>

                <div className="mf">
                  <label htmlFor="sbx-peso">
                    Peso Estimado (libras) *
                  </label>

                  <input
                    id="sbx-peso"
                    type="number"
                    required
                    min="0.01"
                    max="100000"
                    step="0.01"
                    placeholder="0.0 lb"
                    value={form.pesoLibras}
                    disabled={guardando}
                    onChange={(evento) =>
                      setForm((actual) => ({
                        ...actual,
                        pesoLibras:
                          evento.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {/* MÉTODO Y ESTADO */}
              <div className="sbx-package-form-row">
                <div className="mf">
                  <label htmlFor="sbx-metodo">
                    Método de entrega *
                  </label>

                  <select
                    id="sbx-metodo"
                    required
                    value={form.idMetodoEntrega}
                    disabled={guardando}
                    onChange={(evento) =>
                      setForm((actual) => ({
                        ...actual,
                        idMetodoEntrega: Number(
                          evento.target.value
                        ),
                      }))
                    }
                  >
                    <option value={0}>
                      Seleccionar método
                    </option>

                    {catalogos?.metodosEntrega.map(
                      (metodo) => (
                        <option
                          key={metodo.id}
                          value={metodo.id}
                        >
                          {metodo.nombre}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="mf">
                  <label htmlFor="sbx-estado">
                    {editando
                      ? "Estado actual"
                      : "Estado Inicial *"}
                  </label>

                  <select
                    id="sbx-estado"
                    required={!editando}
                    value={form.idEstadoInicial}
                    disabled={guardando || !!editando}
                    onChange={(evento) =>
                      setForm((actual) => ({
                        ...actual,
                        idEstadoInicial: Number(
                          evento.target.value
                        ),
                      }))
                    }
                  >
                    <option value={0}>
                      Seleccionar estado
                    </option>

                    {catalogos?.estadosPaquete.map(
                      (estado) => (
                        <option
                          key={estado.id}
                          value={estado.id}
                        >
                          {estado.nombre}
                        </option>
                      )
                    )}
                  </select>

                  {editando && (
                    <small className="sbx-package-hint">
                      El estado se modifica desde
                      las acciones de la tabla.
                    </small>
                  )}
                </div>
              </div>

              {/* VIAJE */}
              <div className="mf">
                <label htmlFor="sbx-viaje">
                  Viaje asignado (opcional)
                </label>

                <select
                  id="sbx-viaje"
                  value={form.idViaje ?? ""}
                  disabled={guardando}
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      idViaje: evento.target.value
                        ? Number(evento.target.value)
                        : null,
                    }))
                  }
                >
                  <option value="">
                    Sin viaje asignado
                  </option>

                  {viajes.map((viaje) => (
                    <option
                      key={viaje.idViaje}
                      value={viaje.idViaje}
                    >
                      {viaje.codigoViaje} · {viaje.ruta}
                    </option>
                  ))}

                  {editando?.idViaje &&
                    !viajes.some(
                      (viaje) =>
                        viaje.idViaje ===
                        editando.idViaje
                    ) && (
                      <option value={editando.idViaje}>
                        {editando.codigoViaje ||
                          "Viaje asignado"}
                      </option>
                    )}
                </select>
              </div>

              {/* DESCRIPCIÓN */}
              <div className="mf">
                <label htmlFor="sbx-descripcion">
                  Descripción del Contenido
                </label>

                <textarea
                  id="sbx-descripcion"
                  rows={3}
                  maxLength={255}
                  value={form.descripcion}
                  disabled={guardando}
                  placeholder="Detalla el contenido del paquete"
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      descripcion:
                        evento.target.value,
                    }))
                  }
                />
              </div>

              {/* DESTINO */}
              <div className="mf">
                <label htmlFor="sbx-destino">
                  Lugar de Entrega o Destino
                </label>

                <textarea
                  id="sbx-destino"
                  rows={3}
                  maxLength={150}
                  value={form.lugarEntrega}
                  disabled={guardando}
                  placeholder="Dirección de entrega del paquete"
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      lugarEntrega:
                        evento.target.value,
                    }))
                  }
                />
              </div>

              {/* OBSERVACIONES */}
              <div className="mf">
                <label htmlFor="sbx-observaciones">
                  Observaciones del Paquete
                </label>

                <textarea
                  id="sbx-observaciones"
                  rows={2}
                  maxLength={255}
                  value={form.observaciones}
                  disabled={guardando}
                  placeholder="Sin observaciones"
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      observaciones:
                        evento.target.value,
                    }))
                  }
                />
              </div>

              {/* BOTONES */}
              <div className="m-actions sbx-package-actions">
                <button
                  type="button"
                  className="mbtn cancel"
                  disabled={guardando}
                  onClick={cerrarFormulario}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="mbtn ok"
                  disabled={guardando}
                >
                  {guardando
                    ? "Guardando..."
                    : "Guardar paquete"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* =============================================
          MODAL: DETALLE DEL PAQUETE
          ============================================= */}
      {detalle && (
        <div className="modal-overlay show">
          <section
            className="modal wide sbx-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sbx-detail-title"
          >
            {/* ENCABEZADO */}
            <header className="sbx-detail-header">
              <div>
                <span className="sbx-detail-eyebrow">
                  INFORMACIÓN DEL ENVÍO
                </span>

                <h2 id="sbx-detail-title">
                  {detalle.codigoRastreo}
                </h2>
              </div>

              <button
                type="button"
                className="sbx-detail-close"
                onClick={() => setDetalle(null)}
                aria-label="Cerrar detalle"
              >
                <X size={19} />
              </button>
            </header>

            {/* CONTENIDO */}
            <div className="sbx-detail-body">
              {/* ESTADO ACTUAL */}
              <div className="sbx-detail-current">
                <span>ESTADO ACTUAL</span>

                <strong>{detalle.estado}</strong>
              </div>

              {/* CLIENTE */}
              <section className="sbx-detail-card">
                <h3>Información del cliente</h3>

                <div className="sbx-detail-fields">
                  <div className="sbx-detail-field">
                    <span>Nombre completo</span>
                    <strong>
                      {detalle.clienteNombre}
                    </strong>
                  </div>

                  <div className="sbx-detail-field">
                    <span>Teléfono</span>
                    <strong>
                      {detalle.clienteTelefono ||
                        "No registrado"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field sbx-detail-field-full">
                    <span>Correo electrónico</span>
                    <strong>
                      {detalle.clienteCorreo ||
                        "No registrado"}
                    </strong>
                  </div>
                </div>
              </section>

              {/* PAQUETE */}
              <section className="sbx-detail-card">
                <h3>Información del paquete</h3>

                <div className="sbx-detail-fields">
                  <div className="sbx-detail-field">
                    <span>Tienda de procedencia</span>
                    <strong>
                      {detalle.tiendaProcedencia ||
                        "Sin definir"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field">
                    <span>Peso del paquete</span>
                    <strong>
                      {detalle.pesoLibras} lb
                    </strong>
                  </div>

                  <div className="sbx-detail-field">
                    <span>Precio registrado</span>
                    <strong>
                      {detalle.precioTotal !== null
                        ? dinero(detalle.precioTotal)
                        : "Sin pago registrado"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field">
                    <span>Fecha de recepción</span>
                    <strong>
                      {fechaHora(
                        detalle.fechaHoraRecepcion
                      )}
                    </strong>
                  </div>

                  <div className="sbx-detail-field sbx-detail-field-full">
                    <span>Descripción del contenido</span>
                    <strong>
                      {detalle.descripcion ||
                        "Sin descripción"}
                    </strong>
                  </div>
                </div>
              </section>

              {/* VIAJE Y ENTREGA */}
              <section className="sbx-detail-card">
                <h3>Viaje y entrega</h3>

                <div className="sbx-detail-fields">
                  <div className="sbx-detail-field">
                    <span>Viaje asignado</span>
                    <strong>
                      {detalle.codigoViaje ||
                        "Sin viaje asignado"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field">
                    <span>Método de entrega</span>
                    <strong>
                      {detalle.metodoEntrega ||
                        "Sin definir"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field sbx-detail-field-full">
                    <span>Lugar de entrega</span>
                    <strong>
                      {detalle.lugarEntrega ||
                        "Sin definir"}
                    </strong>
                  </div>

                  <div className="sbx-detail-field sbx-detail-field-full">
                    <span>Observaciones</span>
                    <strong>
                      {detalle.observaciones ||
                        "Sin observaciones"}
                    </strong>
                  </div>
                </div>
              </section>

              {/* SEGUIMIENTO ORDENADO */}
              <section className="sbx-detail-card sbx-history-card">
                <h3>Seguimiento del paquete</h3>

                <p className="sbx-history-subtitle">
                  Progreso del envío desde su recepción
                  hasta la entrega final.
                </p>

                <div className="sbx-history-steps">
                  {obtenerSecuencia(
                    detalle.estado,
                    detalle.historial ?? []
                  ).map((etapa, indice) => {
                    const realizado =
                      etapa.completado || etapa.actual;

                    return (
                      <div
                        key={etapa.estado}
                        className={[
                          "sbx-history-step",
                          etapa.completado
                            ? "completed"
                            : "",
                          etapa.actual ? "current" : "",
                          etapa.pendiente
                            ? "pending"
                            : "",
                        ].join(" ")}
                      >
                        <div className="sbx-history-track">
                          <span className="sbx-history-circle">
                            {realizado ? (
                              <Check size={15} />
                            ) : (
                              indice + 1
                            )}
                          </span>

                          {indice <
                            SECUENCIA_ESTADOS.length - 1 && (
                            <span className="sbx-history-line" />
                          )}
                        </div>

                        <div className="sbx-history-info">
                          <div className="sbx-history-heading">
                            <strong>
                              {etapa.estado}
                            </strong>

                            <span className="sbx-history-label">
                              {etapa.actual
                                ? "Estado actual"
                                : etapa.completado
                                  ? "Completado"
                                  : etapa.pendiente
                                    ? "Pendiente"
                                    : "Sin determinar"}
                            </span>
                          </div>

                          <small>
                            {etapa.fecha
                              ? fechaHora(etapa.fecha)
                              : realizado
                                ? "Sin fecha registrada"
                                : "Pendiente"}
                          </small>

                          {etapa.usuario && (
                            <small>
                              Registrado por:{" "}
                              {etapa.usuario}
                            </small>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {obtenerIndiceEstado(
                  detalle.estado
                ) === -1 && (
                  <p className="sbx-history-warning">
                    El estado actual no corresponde a
                    la secuencia de seguimiento.
                  </p>
                )}
              </section>
            </div>

            {/* PIE */}
            <footer className="sbx-detail-footer">
              <button
                type="button"
                className="sbx-detail-done"
                onClick={() => setDetalle(null)}
              >
                Entendido
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* NOTIFICACIONES */}
      <Notice
        notice={aviso.notice}
        onDismiss={aviso.clear}
      />

      {/* =============================================
          ESTILOS DE FORMULARIO Y DETALLE
          ============================================= */}
      <style jsx global>{`
        /* FORMULARIO NUEVO / MODIFICAR */

        .salvy-packages-prototype .sbx-package-form-modal {
          width: min(94vw, 630px);
          max-width: 630px;
          max-height: calc(100dvh - 36px);
          overflow-y: auto;
          overflow-x: hidden;
          padding: 24px 32px 28px;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: #888 transparent;
        }

        .salvy-packages-prototype
        .sbx-package-form-modal h2 {
          margin: 0 0 22px;
          text-align: center;
          font-size: 24px;
          font-weight: 700;
          color: #fff;
        }

        .salvy-packages-prototype
        .sbx-package-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf {
          min-width: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 7px;
          text-align: left;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf label {
          color: #fff;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.35;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf input,
        .salvy-packages-prototype
        .sbx-package-form .mf select,
        .salvy-packages-prototype
        .sbx-package-form .mf textarea {
          width: 100%;
          min-width: 0;
          border: 1px solid transparent;
          border-radius: 9px;
          background: #f1f3f8;
          color: #111827;
          font-size: 14px;
          font-weight: 400;
          outline: none;
          box-sizing: border-box;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf input,
        .salvy-packages-prototype
        .sbx-package-form .mf select {
          height: 48px;
          padding: 0 16px;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf textarea {
          min-height: 72px;
          padding: 13px 16px;
          resize: vertical;
          line-height: 1.5;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf input::placeholder,
        .salvy-packages-prototype
        .sbx-package-form .mf textarea::placeholder {
          color: #90a0b7;
          opacity: 1;
        }

        .salvy-packages-prototype
        .sbx-package-form .mf input:focus,
        .salvy-packages-prototype
        .sbx-package-form .mf select:focus,
        .salvy-packages-prototype
        .sbx-package-form .mf textarea:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 2px
            rgba(37, 99, 235, 0.16);
        }

        .salvy-packages-prototype
        .sbx-package-form-row {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        /* BUSCADOR CLIENTES */

        .salvy-packages-prototype
        .sbx-client-combobox {
          position: relative;
          width: 100%;
        }

        .salvy-packages-prototype
        .sbx-client-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }

        .salvy-packages-prototype
        .sbx-client-input-wrap > svg {
          position: absolute;
          left: 15px;
          z-index: 1;
          color: #64748b;
          pointer-events: none;
        }

        .salvy-packages-prototype
        .sbx-package-form
        .sbx-client-input-wrap input {
          padding-left: 44px;
          padding-right: 43px;
          border: 2px solid transparent;
        }

        .salvy-packages-prototype
        .sbx-client-toggle {
          position: absolute;
          right: 7px;
          top: 50%;
          transform: translateY(-50%);
          width: 34px;
          height: 34px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: #64748b;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .salvy-packages-prototype
        .sbx-client-options {
          position: relative;
          z-index: 100;
          max-height: 220px;
          overflow-y: auto;
          background: #fff;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          box-shadow: 0 12px 28px
            rgba(0, 0, 0, 0.3);
          padding: 5px;
          margin-top: 5px;
        }

        .salvy-packages-prototype
        .sbx-client-option {
          width: 100%;
          min-height: 54px;
          padding: 9px 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #111827;
          cursor: pointer;
          text-align: left;
        }

        .salvy-packages-prototype
        .sbx-client-option:hover,
        .salvy-packages-prototype
        .sbx-client-option[aria-selected="true"] {
          background: #eff6ff;
        }

        .salvy-packages-prototype
        .sbx-client-option-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .salvy-packages-prototype
        .sbx-client-option-info strong {
          font-size: 13px;
          font-weight: 700;
          color: #111827;
        }

        .salvy-packages-prototype
        .sbx-client-option-info small {
          color: #64748b;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .salvy-packages-prototype
        .sbx-client-option > svg {
          color: #16a34a;
          flex-shrink: 0;
        }

        .salvy-packages-prototype
        .sbx-client-empty {
          padding: 13px;
          margin: 0;
          color: #64748b;
          font-size: 13px;
          text-align: center;
        }

        .salvy-packages-prototype
        .sbx-client-selected {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-top: 3px;
          color: #86efac;
          font-size: 12px;
        }

        .salvy-packages-prototype
        .sbx-package-hint {
          color: #9aa5b8;
          font-size: 11px;
          line-height: 1.4;
        }

        .salvy-packages-prototype
        .sbx-package-actions {
          margin-top: 10px;
          padding-top: 10px;
          justify-content: center;
          gap: 12px;
        }

        /* MODAL DETALLE */

        .salvy-packages-prototype
        .sbx-detail-modal {
          display: flex;
          flex-direction: column;
          width: min(94vw, 700px);
          max-width: 700px;
          max-height: calc(100dvh - 40px);
          padding: 0;
          overflow: hidden;
          border-radius: 18px;
          background: #131518;
          color: #fff;
          text-align: left;
        }

        .salvy-packages-prototype
        .sbx-detail-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding: 24px 28px 19px;
          border-bottom: 1px solid #303640;
          flex-shrink: 0;
        }

        .salvy-packages-prototype
        .sbx-detail-eyebrow {
          display: block;
          margin-bottom: 7px;
          color: #93a4bb;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.8px;
        }

        .salvy-packages-prototype
        .sbx-detail-header h2 {
          margin: 0;
          color: #fff;
          font-size: 25px;
          font-weight: 700;
          text-align: left;
        }

        .salvy-packages-prototype
        .sbx-detail-close {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 35px;
          height: 35px;
          padding: 0;
          border: 1px solid #49515e;
          border-radius: 8px;
          background: #292e36;
          color: #fff;
          cursor: pointer;
          flex-shrink: 0;
        }

        .salvy-packages-prototype
        .sbx-detail-close:hover {
          background: #3b4350;
        }

        .salvy-packages-prototype
        .sbx-detail-body {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 20px 28px;
          scrollbar-width: thin;
          scrollbar-color: #64748b transparent;
        }

        .salvy-packages-prototype
        .sbx-detail-current {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 16px 19px;
          margin-bottom: 17px;
          border: 1px solid #334155;
          border-radius: 10px;
          background: #233044;
        }

        .salvy-packages-prototype
        .sbx-detail-current span {
          color: #aebed1;
          font-size: 11px;
          font-weight: 600;
        }

        .salvy-packages-prototype
        .sbx-detail-current strong {
          color: #86efac;
          font-size: 19px;
          font-weight: 700;
        }

        .salvy-packages-prototype
        .sbx-detail-card {
          display: block;
          padding: 19px;
          margin-bottom: 15px;
          border: 1px solid #39424e;
          border-radius: 11px;
          background: #252a32;
          text-align: left;
        }

        .salvy-packages-prototype
        .sbx-detail-card h3 {
          margin: 0 0 17px;
          color: #fff;
          font-size: 16px;
          font-weight: 700;
        }

        .salvy-packages-prototype
        .sbx-detail-fields {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 17px 22px;
          width: 100%;
        }

        .salvy-packages-prototype
        .sbx-detail-field {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 6px;
          min-width: 0;
        }

        .salvy-packages-prototype
        .sbx-detail-field > span {
          display: block;
          width: 100%;
          color: #a9b8cb;
          font-size: 12px;
          line-height: 1.4;
        }

        .salvy-packages-prototype
        .sbx-detail-field > strong {
          display: block;
          width: 100%;
          color: #fff;
          font-size: 14px;
          font-weight: 600;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .salvy-packages-prototype
        .sbx-detail-field-full {
          grid-column: 1 / -1;
        }

        /* HISTORIAL ORDENADO */

        .salvy-packages-prototype
        .sbx-history-card {
          background: #252a32;
        }

        .salvy-packages-prototype
        .sbx-history-card h3 {
          margin-bottom: 6px;
        }

        .salvy-packages-prototype
        .sbx-history-subtitle {
          margin: 0 0 22px;
          font-size: 12px;
          line-height: 1.5;
          color: #a5b2c4;
        }

        .salvy-packages-prototype
        .sbx-history-steps {
          display: flex;
          flex-direction: column;
        }

        .salvy-packages-prototype
        .sbx-history-step {
          display: grid;
          grid-template-columns: 32px minmax(0, 1fr);
          column-gap: 13px;
          min-height: 83px;
        }

        .salvy-packages-prototype
        .sbx-history-track {
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .salvy-packages-prototype
        .sbx-history-circle {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          flex-shrink: 0;
          border: 2px solid #566171;
          border-radius: 50%;
          background: #303844;
          color: #94a3b8;
          font-size: 12px;
          font-weight: 700;
        }

        .salvy-packages-prototype
        .sbx-history-line {
          width: 2px;
          flex: 1;
          min-height: 24px;
          background: #475569;
        }

        .salvy-packages-prototype
        .sbx-history-step.completed
        .sbx-history-circle {
          border-color: #10b981;
          background: #10b981;
          color: #fff;
        }

        .salvy-packages-prototype
        .sbx-history-step.completed
        .sbx-history-line {
          background: #10b981;
        }

        .salvy-packages-prototype
        .sbx-history-step.current
        .sbx-history-circle {
          border-color: #60a5fa;
          background: #2563eb;
          color: #fff;
        }

        .salvy-packages-prototype
        .sbx-history-info {
          padding: 3px 0 22px;
          min-width: 0;
        }

        .salvy-packages-prototype
        .sbx-history-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 7px;
        }

        .salvy-packages-prototype
        .sbx-history-heading strong {
          color: #e2e8f0;
          font-size: 14px;
          font-weight: 600;
        }

        .salvy-packages-prototype
        .sbx-history-step.pending
        .sbx-history-heading strong {
          color: #8793a5;
        }

        .salvy-packages-prototype
        .sbx-history-label {
          font-size: 11px;
          color: #94a3b8;
        }

        .salvy-packages-prototype
        .sbx-history-step.current
        .sbx-history-label {
          color: #93c5fd;
          font-weight: 600;
        }

        .salvy-packages-prototype
        .sbx-history-step.completed
        .sbx-history-label {
          color: #6ee7b7;
        }

        .salvy-packages-prototype
        .sbx-history-info small {
          display: block;
          margin-top: 4px;
          color: #9eacbf;
          font-size: 12px;
          line-height: 1.4;
        }

        .salvy-packages-prototype
        .sbx-history-step:last-child {
          min-height: auto;
        }

        .salvy-packages-prototype
        .sbx-history-step:last-child
        .sbx-history-info {
          padding-bottom: 0;
        }

        .salvy-packages-prototype
        .sbx-history-warning {
          margin-top: 16px;
          color: #fbbf24;
          font-size: 12px;
          line-height: 1.5;
        }

        /* PIE DEL MODAL */

        .salvy-packages-prototype
        .sbx-detail-footer {
          display: flex;
          justify-content: center;
          padding: 16px 28px;
          border-top: 1px solid #303640;
          flex-shrink: 0;
        }

        .salvy-packages-prototype
        .sbx-detail-done {
          min-height: 44px;
          padding: 0 26px;
          border: 0;
          border-radius: 9px;
          background: #fff;
          color: #111827;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        .salvy-packages-prototype
        .sbx-detail-done:hover {
          background: #e2e8f0;
        }

        /* RESPONSIVE */

        @media (max-width: 640px) {
          .salvy-packages-prototype
          .sbx-package-form-modal {
            width: calc(100vw - 20px);
            max-height: calc(100dvh - 20px);
            padding: 20px 16px;
          }

          .salvy-packages-prototype
          .sbx-package-form-row {
            grid-template-columns: 1fr;
          }

          .salvy-packages-prototype
          .sbx-package-form-modal h2 {
            font-size: 21px;
          }

          .salvy-packages-prototype
          .sbx-detail-modal {
            width: calc(100vw - 20px);
            max-height: calc(100dvh - 20px);
          }

          .salvy-packages-prototype
          .sbx-detail-header,
          .salvy-packages-prototype
          .sbx-detail-body,
          .salvy-packages-prototype
          .sbx-detail-footer {
            padding-left: 17px;
            padding-right: 17px;
          }

          .salvy-packages-prototype
          .sbx-detail-fields {
            grid-template-columns: 1fr;
          }

          .salvy-packages-prototype
          .sbx-detail-field-full {
            grid-column: auto;
          }

          .salvy-packages-prototype
          .sbx-detail-header h2 {
            font-size: 21px;
          }
        }
      `}</style>
    </div>
  );
}

export default function PaquetesPage() {
  return (
    <Suspense fallback={<p>Cargando paquetes...</p>}>
      <PaquetesContenido />
    </Suspense>
  );
}
