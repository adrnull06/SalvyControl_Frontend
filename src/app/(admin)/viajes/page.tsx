"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import { fechaCorta } from "@/lib/formatters";
import { Notice, useNotice } from "@/components/ui/Notice";
import ActionDialog from "@/components/ui/ActionDialog";
import GlobalSearch from "@/components/layout/GlobalSearch";

type EstadoViaje = "Planificado" | "En proceso" | "Finalizado";
type FiltroViaje = "todos" | "planificado" | "en_proceso" | "finalizado";

type Viaje = {
  idViaje: number;
  codigoViaje: string;
  lugarOrigen: string;
  lugarDestino: string;
  fechaSalida: string | null;
  fechaLlegada: string | null;
  fechaFinalizacion: string | null;
  estado: EstadoViaje;
  observaciones: string | null;
  totalPaquetes: number;
};

type Resumen = {
  viajesActivos: number;
  paquetesEnViajesActivos: number;
  proximaSalida: string | null;
};

type Formulario = {
  lugarOrigen: string;
  lugarDestino: string;
  fechaSalida: string;
  fechaLlegada: string;
  estado: "Planificado" | "En proceso";
  observaciones: string;
};

type Confirmacion = {
  tipo: "eliminar" | "finalizar";
  viaje: Viaje;
} | null;

type RespuestaMensaje = { mensaje?: string; };

const formularioInicial: Formulario = {
  lugarOrigen: "",
  lugarDestino: "",
  fechaSalida: "",
  fechaLlegada: "",
  estado: "Planificado",
  observaciones: "",
};

const filtros: { valor: FiltroViaje; texto: string }[] = [
  { valor: "todos", texto: "Todos los viajes" },
  { valor: "en_proceso", texto: "En Proceso" },
  { valor: "planificado", texto: "Programados" },
  { valor: "finalizado", texto: "Finalizados" },
];

function fechaInput(valor: string | null): string { return valor?.slice(0, 10) ?? ""; }
function mostrarFecha(valor: string | null): string { return valor ? fechaCorta(valor) : "Sin fecha"; }
function textoEstado(estado: EstadoViaje): string {
  if (estado === "Planificado") return "Programado";
  if (estado === "En proceso") return "En Proceso";
  return "Finalizado";
}
function errorLegible(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Ocurrió un error inesperado.";
}

function PantallaViajes() {
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [ciudades, setCiudades] = useState<string[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesando, setProcesando] = useState(false);

  const [formAbierto, setFormAbierto] = useState(false);
  const [editando, setEditando] = useState<Viaje | null>(null);
  const [form, setForm] = useState<Formulario>({ ...formularioInicial });

  const [filtro, setFiltro] = useState<FiltroViaje>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [q, setQ] = useState("");
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);

  const operacionEnCurso = useRef(false);
  const peticionListado = useRef(0);

  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  const cargar = useCallback(async () => {
    const numeroPeticion = ++peticionListado.current;
    setCargando(true);
    try {
      const [respuestaViajes, respuestaResumen] = await Promise.all([
        api<{ datos: Viaje[] }>("/viajes?filtro=todos"),
        api<Resumen>("/viajes/resumen"),
      ]);

      if (numeroPeticion !== peticionListado.current) return;
      setViajes(respuestaViajes.datos ?? []);
      setResumen(respuestaResumen);
    } catch (error) {
      if (numeroPeticion === peticionListado.current) notificarError(error);
    } finally {
      if (numeroPeticion === peticionListado.current) setCargando(false);
    }
  }, [notificarError]);

  useEffect(() => { void cargar(); }, [cargar]);

  useEffect(() => {
    let activo = true;
    api<{ datos: string[] }>("/viajes/ciudades")
      .then((respuesta) => { if (activo) setCiudades(Array.isArray(respuesta.datos) ? respuesta.datos : []); })
      .catch(() => { if (activo) setCiudades([]); });
    return () => { activo = false; };
  }, []);

  const viajesFiltrados = useMemo(() => {
    const texto = q.trim().toLowerCase();
    return viajes.filter((viaje) => {
      const coincideEstado = filtro === "todos" || (filtro === "planificado" && viaje.estado === "Planificado") || (filtro === "en_proceso" && viaje.estado === "En proceso") || (filtro === "finalizado" && viaje.estado === "Finalizado");
      const coincideBusqueda = !texto || viaje.codigoViaje.toLowerCase().includes(texto) || viaje.lugarOrigen.toLowerCase().includes(texto) || viaje.lugarDestino.toLowerCase().includes(texto);
      return coincideEstado && coincideBusqueda;
    });
  }, [viajes, filtro, q]);

  function abrirNuevo() {
    if (operacionEnCurso.current) return;
    setEditando(null);
    setForm({ ...formularioInicial });
    setFormAbierto(true);
  }

  function abrirEdicion(viaje: Viaje) {
    if (operacionEnCurso.current) return;
    if (viaje.estado === "Finalizado") return notificarError(new Error("Los viajes finalizados no se pueden modificar."));

    setEditando(viaje);
    setForm({
      lugarOrigen: viaje.lugarOrigen,
      lugarDestino: viaje.lugarDestino,
      fechaSalida: fechaInput(viaje.fechaSalida),
      fechaLlegada: fechaInput(viaje.fechaLlegada),
      estado: viaje.estado,
      observaciones: viaje.observaciones ?? "",
    });
    setFormAbierto(true);
  }

  function cerrarFormulario() {
    if (operacionEnCurso.current) return;
    setFormAbierto(false);
    setEditando(null);
    setForm({ ...formularioInicial });
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (operacionEnCurso.current) return;
    if (editando?.estado === "Finalizado") return notificarError(new Error("Un viaje finalizado no puede modificarse."));

    const origen = form.lugarOrigen.trim();
    const destino = form.lugarDestino.trim();
    const observaciones = form.observaciones.trim();

    if (origen.length < 2 || destino.length < 2) return notificarError(new Error("Origen y destino deben tener al menos dos caracteres."));
    if (origen.toLowerCase() === destino.toLowerCase()) return notificarError(new Error("El origen y el destino deben ser diferentes."));
    if (!form.fechaSalida || !form.fechaLlegada) return notificarError(new Error("Debes completar ambas fechas."));
    if (form.fechaLlegada < form.fechaSalida) return notificarError(new Error("La fecha de llegada no puede ser anterior a la salida."));

    const datos: Partial<Formulario> = {};

    if (!editando) {
      Object.assign(datos, { lugarOrigen: origen, lugarDestino: destino, fechaSalida: form.fechaSalida, fechaLlegada: form.fechaLlegada, estado: form.estado, observaciones });
    } else {
      if (origen !== editando.lugarOrigen) datos.lugarOrigen = origen;
      if (destino !== editando.lugarDestino) datos.lugarDestino = destino;
      if (form.fechaSalida !== fechaInput(editando.fechaSalida)) datos.fechaSalida = form.fechaSalida;
      if (form.fechaLlegada !== fechaInput(editando.fechaLlegada)) datos.fechaLlegada = form.fechaLlegada;
      if (form.estado !== editando.estado) datos.estado = form.estado;
      if (observaciones !== (editando.observaciones ?? "").trim()) datos.observaciones = observaciones;

      if (Object.keys(datos).length === 0) return notificarError(new Error("No has realizado cambios en este viaje."));
    }

    operacionEnCurso.current = true;
    setGuardando(true);
    let guardadoCorrectamente = false;

    try {
      const esEdicion = editando !== null;
      const ruta = esEdicion ? `/viajes/${editando.idViaje}` : "/viajes";
      const respuesta = await api<RespuestaMensaje>(ruta, { method: esEdicion ? "PATCH" : "POST", body: JSON.stringify(datos) });

      guardadoCorrectamente = true;
      setFormAbierto(false);
      setEditando(null);
      setForm({ ...formularioInicial });
      notificarExito(respuesta.mensaje || (esEdicion ? "Viaje modificado correctamente." : "Viaje creado correctamente."));
    } catch (error) {
      console.error("Error al guardar viaje:", error);
      notificarError(error);
    } finally {
      operacionEnCurso.current = false;
      setGuardando(false);
    }

    if (guardadoCorrectamente) void cargar();
  }

  function solicitarEliminar(viaje: Viaje) {
    if (operacionEnCurso.current) return;
    if (viaje.estado === "Finalizado") return notificarError(new Error("Los viajes finalizados no pueden eliminarse."));
    if (viaje.totalPaquetes > 0) return notificarError(new Error(`No se puede eliminar el viaje porque tiene ${viaje.totalPaquetes} paquete(s) vinculado(s).`));
    setConfirmacion({ tipo: "eliminar", viaje });
  }

  function solicitarFinalizar(viaje: Viaje) {
    if (operacionEnCurso.current) return;
    if (viaje.estado !== "En proceso") return notificarError(new Error("Solo se pueden finalizar viajes En Proceso."));
    setConfirmacion({ tipo: "finalizar", viaje });
  }

  async function ejecutarConfirmacion() {
    if (!confirmacion || operacionEnCurso.current) return;
    const { viaje, tipo } = confirmacion;
    operacionEnCurso.current = true;
    setProcesando(true);
    let realizado = false;

    try {
      let respuesta: RespuestaMensaje;
      if (tipo === "eliminar") {
        if (viaje.estado === "Finalizado" || viaje.totalPaquetes > 0) throw new Error("No se puede eliminar este viaje.");
        respuesta = await api<RespuestaMensaje>(`/viajes/${viaje.idViaje}`, { method: "DELETE" });
      } else {
        if (viaje.estado !== "En proceso") throw new Error("El viaje debe estar En Proceso para finalizarlo.");
        respuesta = await api<RespuestaMensaje>(`/viajes/${viaje.idViaje}/finalizar`, { method: "POST" });
      }
      realizado = true;
      setConfirmacion(null);
      notificarExito(respuesta.mensaje || (tipo === "finalizar" ? "Viaje completado correctamente." : "Viaje eliminado correctamente."));
    } catch (error) {
      console.error(`Error al ${tipo} viaje:`, errorLegible(error));
      setConfirmacion(null);
      notificarError(error);
    } finally {
      operacionEnCurso.current = false;
      setProcesando(false);
    }

    if (realizado) void cargar();
  }

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setQ(busqueda.trim());
  }

  return (
    <div className="salvy-trips-prototype">
      <header className="page-header">
        <h1 className="page-title">Control de Viajes</h1>
        <div className="search-box-wrapper">
          <GlobalSearch />
        </div>
        <button type="button" className="btn btn-add" onClick={abrirNuevo} disabled={guardando || procesando}>
          + Programar un nuevo viaje
        </button>
      </header>

      <div className="trips-summary">
        <div className="trips-summary-card">
          <span className="summary-label">Viajes activos</span>
          <strong className="summary-value dark">{resumen?.viajesActivos ?? "—"}</strong>
        </div>
        <div className="trips-summary-card">
          <span className="summary-label">Paquetes asignados</span>
          <strong className="summary-value blue">{resumen?.paquetesEnViajesActivos ?? "—"}</strong>
        </div>
        <div className="trips-summary-card">
          <span className="summary-label">Próxima salida</span>
          <strong className="summary-value amber">{mostrarFecha(resumen?.proximaSalida ?? null)}</strong>
        </div>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            {filtros.map((item) => (
              <button key={item.valor} type="button" className={filtro === item.valor ? "tab active" : "tab"} onClick={() => setFiltro(item.valor)}>
                {item.texto}
              </button>
            ))}
          </div>
          <form className="toolbar-end" onSubmit={buscar}>
            <input type="search" className="filter-input" placeholder="Buscar por código de viaje..." aria-label="Buscar viajes" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </form>
        </div>

        {cargando ? (
          <p className="hint-inline">Cargando viajes...</p>
        ) : viajesFiltrados.length === 0 ? (
          <p className="hint-inline">No se encontraron viajes.</p>
        ) : (
          <div className="trips-grid">
            {viajesFiltrados.map((viaje) => {
              const finalizado = viaje.estado === "Finalizado";
              const enProceso = viaje.estado === "En proceso";
              const tienePaquetes = viaje.totalPaquetes > 0;
              const puedeEliminar = !finalizado && !tienePaquetes;

              return (
                <article key={viaje.idViaje} className={`trip-card ${finalizado ? "trip-card-done" : ""}`}>
                  <div className="trip-card-header">
                    <Link className="trip-code" href={`/paquetes?q=${encodeURIComponent(viaje.codigoViaje)}`}>
                      #{viaje.codigoViaje}
                    </Link>
                    <span className="trip-status" data-status={viaje.estado}>
                      {textoEstado(viaje.estado)}
                    </span>
                  </div>

                  <h3 className="trip-route">Ruta: {viaje.lugarOrigen} - {viaje.lugarDestino}</h3>

                  <div className="trip-dates-box">
                    <div className="date-item">
                      <span>Fecha de Salida:</span>
                      <strong>{mostrarFecha(viaje.fechaSalida)}</strong>
                    </div>
                    <div className="date-item">
                      <span>{finalizado ? "Fecha de Llegada Real:" : "Fecha Est. de Llegada:"}</span>
                      <strong>{mostrarFecha(finalizado ? viaje.fechaFinalizacion || viaje.fechaLlegada : viaje.fechaLlegada)}</strong>
                    </div>
                    <div className="obs-item">
                      <span>Observaciones</span>
                      <strong>{viaje.observaciones?.trim() || "Sin observaciones"}</strong>
                    </div>
                  </div>

                  <div className="trip-occupancy">
                    <span>Ocupación del Viaje</span>
                    <strong>{viaje.totalPaquetes} {viaje.totalPaquetes === 1 ? "Paquete" : "Paquetes"}</strong>
                  </div>

                  <div className="trip-actions">
                    {finalizado ? (
                      <button type="button" className="btn-sm muted" disabled title="Este viaje ya está completado">Completado</button>
                    ) : (
                      <>
                        <div className="actions-left">
                          <button type="button" className="btn-sm outline" onClick={() => abrirEdicion(viaje)} disabled={guardando || procesando}>Modificar</button>
                          <button type="button" className="btn-sm danger" disabled={!puedeEliminar || guardando || procesando} title={tienePaquetes ? `No se puede eliminar: ${viaje.totalPaquetes} paquete(s) vinculados` : "Eliminar viaje"} onClick={() => solicitarEliminar(viaje)}>Eliminar</button>
                        </div>
                        {enProceso && (
                          <button type="button" className="btn-sm outline-green" disabled={guardando || procesando} onClick={() => solicitarFinalizar(viaje)}>Dar por finalizado</button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {formAbierto && (
        <div className="modal-overlay show">
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="viaje-modal-title">
            <h2 id="viaje-modal-title">{editando ? "Modificar viaje" : "Programar Nuevo Viaje"}</h2>
            <form onSubmit={guardar}>
              <div className="m-row">
                <div className="mf">
                  <label htmlFor="codigo-viaje">Código de Viaje *</label>
                  <input id="codigo-viaje" value={editando?.codigoViaje ?? "Se generará automáticamente"} disabled readOnly />
                </div>
                <div className="mf">
                  <label htmlFor="estado-viaje">Estado Inicial *</label>
                  <select id="estado-viaje" value={form.estado} onChange={(e) => setForm((ant) => ({ ...ant, estado: e.target.value as Formulario["estado"] }))}>
                    <option value="Planificado">Programado</option>
                    <option value="En proceso">En Proceso</option>
                  </select>
                </div>
              </div>

              <div className="m-row">
                <div className="mf">
                  <label htmlFor="origen-viaje">Lugar de Origen *</label>
                  <input id="origen-viaje" required minLength={2} maxLength={50} list="ciudades-viaje" value={form.lugarOrigen} onChange={(e) => setForm((ant) => ({ ...ant, lugarOrigen: e.target.value }))} />
                </div>
                <div className="mf">
                  <label htmlFor="destino-viaje">Lugar de Destino *</label>
                  <input id="destino-viaje" required minLength={2} maxLength={50} list="ciudades-viaje" value={form.lugarDestino} onChange={(e) => setForm((ant) => ({ ...ant, lugarDestino: e.target.value }))} />
                </div>
              </div>
              <datalist id="ciudades-viaje">
                {ciudades.map((ciudad) => <option key={ciudad} value={ciudad} />)}
              </datalist>

              <div className="m-row">
                <div className="mf">
                  <label htmlFor="salida-viaje">Fecha de Salida *</label>
                  <input id="salida-viaje" type="date" required value={form.fechaSalida} onChange={(e) => setForm((ant) => ({ ...ant, fechaSalida: e.target.value }))} />
                </div>
                <div className="mf">
                  <label htmlFor="llegada-viaje">Fecha Estimada de Llegada *</label>
                  <input id="llegada-viaje" type="date" required min={form.fechaSalida || undefined} value={form.fechaLlegada} onChange={(e) => setForm((ant) => ({ ...ant, fechaLlegada: e.target.value }))} />
                </div>
              </div>

              <div className="mf">
                <label htmlFor="observaciones-viaje">Observaciones o Notas de Carga</label>
                <textarea id="observaciones-viaje" maxLength={150} placeholder="Indicaciones para aduana..." value={form.observaciones} onChange={(e) => setForm((ant) => ({ ...ant, observaciones: e.target.value }))} />
              </div>

              <div className="m-actions">
                <button type="button" className="mbtn cancel" onClick={cerrarFormulario} disabled={guardando}>Cancelar</button>
                <button type="submit" className="mbtn ok" disabled={guardando}>{guardando ? "Guardando..." : "Guardar viaje"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ActionDialog
        open={confirmacion !== null}
        variant={confirmacion?.tipo === "eliminar" ? "warning" : "confirm"}
        title={confirmacion?.tipo === "finalizar" ? "¿Finalizar este viaje?" : "¿Eliminar este viaje?"}
        message={confirmacion?.tipo === "finalizar" ? `El viaje ${confirmacion.viaje.codigoViaje} quedará completado. No podrá volver a modificarse desde el panel.` : confirmacion ? `Se eliminará el viaje ${confirmacion.viaje.codigoViaje}. Esta acción no se puede deshacer.` : ""}
        confirmLabel={confirmacion?.tipo === "finalizar" ? "Finalizar viaje" : "Eliminar viaje"}
        cancelLabel="Cancelar"
        loading={procesando}
        onConfirm={() => void ejecutarConfirmacion()}
        onClose={() => { if (!procesando) setConfirmacion(null); }}
      />

      <Notice notice={aviso.notice} onDismiss={aviso.clear} />
    </div>
  );
}

export default function Page() {
  return <PantallaViajes />;
}