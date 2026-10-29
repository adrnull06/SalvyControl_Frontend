"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, apiPost, ApiError } from "@/lib/api";
import DataTable from "@/components/ui/DataTable";
import { Notice, useNotice } from "@/components/ui/Notice";
import GlobalSearch from "@/components/layout/GlobalSearch";

type Cliente = {
  idCliente: number;
  nombre: string;
  correo: string;
  telefono: string;
  direccion: string;
  observaciones: string | null;
  fechaRegistro: string;
};

type Respuesta = { datos: Cliente[]; paginacion: { pagina: number; porPagina: number; total: number; totalPaginas: number; }; };
type FormCliente = { nombre: string; correo: string; telefono: string; direccion: string; observaciones: string; };

const inicial: FormCliente = { nombre: "", correo: "", telefono: "", direccion: "", observaciones: "" };

function ClientesContenido() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const aviso = useNotice();

  const q = params.get("q") ?? "";
  const orden = params.get("orden") ?? "todos";
  const pagina = Math.max(1, Number(params.get("pagina")) || 1);

  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [verCliente, setVerCliente] = useState<Cliente | null>(null);
  const [form, setForm] = useState<FormCliente>(inicial);
  const [modal, setModal] = useState(false);
  const [eliminando, setEliminando] = useState<number[] | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [filtroTexto, setFiltroTexto] = useState(q);

  function actualizar(cambios: Record<string, string>) {
    const siguiente = new URLSearchParams(params.toString());
    Object.entries(cambios).forEach(([clave, valor]) => {
      if (valor) siguiente.set(clave, valor);
      else siguiente.delete(clave);
    });
    router.push(`${pathname}?${siguiente.toString()}`);
  }

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const query = new URLSearchParams({ pagina: String(pagina), q, orden });
      const datos = await api<Respuesta>(`/clientes?${query}`);
      setRespuesta(datos);
      setSeleccionados([]);
    } catch (error) { aviso.error(error); }
    finally { setCargando(false); }
  }, [pagina, q, orden, aviso.error]);

  useEffect(() => { void cargar(); }, [cargar]);

  function abrirNuevo() {
    setEditando(null);
    setForm({ ...inicial });
    setErrores({});
    setModal(true);
  }

  async function abrirEdicion(id: number) {
    try {
      const { cliente } = await api<{ cliente: Cliente }>(`/clientes/${id}`);
      setEditando(cliente);
      setForm({
        nombre: cliente.nombre, correo: cliente.correo, telefono: cliente.telefono,
        direccion: cliente.direccion, observaciones: cliente.observaciones ?? "",
      });
      setErrores({});
      setModal(true);
    } catch (error) { aviso.error(error); }
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrores({});
    const datos: FormCliente = {
      nombre: form.nombre.trim(), correo: form.correo.trim().toLowerCase(),
      telefono: form.telefono.trim(), direccion: form.direccion.trim(), observaciones: form.observaciones.trim(),
    };
    const nuevosErrores: Record<string, string> = {};
    if (datos.nombre.length < 2 || datos.nombre.length > 100) nuevosErrores.nombre = "El nombre debe tener entre 2 y 100 caracteres.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo) || datos.correo.length > 100) nuevosErrores.correo = "Ingresa un correo válido.";
    if (datos.telefono.length < 7 || datos.telefono.length > 30 || !/^[0-9+\-()\s]+$/.test(datos.telefono)) nuevosErrores.telefono = "Teléfono inválido.";
    if (datos.direccion.length < 5 || datos.direccion.length > 150) nuevosErrores.direccion = "La dirección debe tener entre 5 y 150 caracteres.";
    if (datos.observaciones.length > 255) nuevosErrores.observaciones = "Máximo 255 caracteres.";

    if (Object.keys(nuevosErrores).length) { setErrores(nuevosErrores); return; }
    setGuardando(true);
    try {
      const resultado = editando
        ? await api<{ mensaje: string }>(`/clientes/${editando.idCliente}`, { method: "PATCH", body: JSON.stringify(datos) })
        : await apiPost<{ mensaje: string }>("/clientes", datos);
      aviso.success(resultado.mensaje);
      setModal(false);
      await cargar();
    } catch (error) {
      aviso.error(error);
      if (error instanceof ApiError) {
        setErrores(Object.fromEntries(error.detalles.filter((d) => d.campo).map((d) => [d.campo!, d.mensaje ?? "Dato inválido"])));
      }
    } finally { setGuardando(false); }
  }

  async function eliminar() {
    if (!eliminando?.length || guardando) return;
    setGuardando(true);
    try {
      const resultado = eliminando.length === 1
        ? await api<{ mensaje: string }>(`/clientes/${eliminando[0]}`, { method: "DELETE" })
        : await apiPost<{ mensaje: string }>("/clientes/eliminar-multiple", { ids: eliminando });
      aviso.success(resultado.mensaje);
      setEliminando(null);
      setSeleccionados([]);
      await cargar();
    } catch (error) { aviso.error(error); }
    finally { setGuardando(false); }
  }

  return (
    <div className="salvy-clients-prototype">
      <header className="page-header">
        <h1 className="page-title">Gestión Clientes</h1>
        <div className="search-box-wrapper">
          <GlobalSearch />
        </div>
        <button className="btn btn-add" onClick={abrirNuevo}>
          + Agregar Cliente
        </button>
      </header>

      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            <button type="button" className={`tab ${orden === "todos" ? "active" : ""}`} onClick={() => actualizar({ orden: "todos", pagina: "1" })}>Todos los Clientes</button>
            <button type="button" className={`tab ${orden === "recientes" ? "active" : ""}`} onClick={() => actualizar({ orden: "recientes", pagina: "1" })}>Más Recientes</button>
            <button type="button" className={`tab ${orden === "alfabetico" ? "active" : ""}`} onClick={() => actualizar({ orden: "alfabetico", pagina: "1" })}>Ordenar por Nombre</button>
          </div>
          <div className="toolbar-end">
             <input 
               className="filter-input" 
               type="search" 
               placeholder="Buscar cliente" 
               value={filtroTexto}
               onChange={(e) => setFiltroTexto(e.target.value)}
               onKeyDown={(e) => { if (e.key === "Enter") actualizar({ q: filtroTexto, pagina: "1" }); }}
             />
          </div>
        </div>

        {seleccionados.length > 0 && (
          <div className="salvy-bulk-actions">
            <span>{seleccionados.length} seleccionados</span>
            <button className="btn-bulk danger" onClick={() => setEliminando(seleccionados)}>Eliminar seleccionados</button>
          </div>
        )}

        <DataTable<Cliente>
          rows={respuesta?.datos ?? []}
          idKey="idCliente"
          selected={seleccionados}
          onSelect={setSeleccionados}
          empty={cargando ? "Cargando clientes..." : "No se encontraron clientes."}
          columns={[
            { title: "Nombre", render: (c) => <span className="cell-strong">{c.nombre}</span> },
            { title: "Correo", render: (c) => <Link href={`/paquetes?q=${encodeURIComponent(c.correo)}`} className="cell-mail">{c.correo}</Link> },
            { title: "Teléfono", render: (c) => c.telefono },
            { title: "Dirección y Referencia", render: (c) => c.direccion },
            {
              title: "Acciones",
              render: (c) => (
                <div className="actions c">
                  <button className="btn-sm outline" onClick={() => setVerCliente(c)}>Ver</button>
                  <button className="btn-sm outline" onClick={() => void abrirEdicion(c.idCliente)}>Modificar</button>
                  <button className="btn-sm danger" onClick={() => setEliminando([c.idCliente])}>Eliminar</button>
                </div>
              ),
            },
          ]}
        />

        <div className="list-foot">
          <span className="list-info">Mostrando {respuesta?.datos.length ?? 0} de {respuesta?.paginacion.total ?? 0} clientes</span>
          <div className="pager">
            <button className="page-btn" disabled={pagina <= 1} onClick={() => actualizar({ pagina: String(pagina - 1) })}>Anterior</button>
            <span className="page-info">Página {pagina} de {respuesta?.paginacion.totalPaginas ?? 1}</span>
            <button className="page-btn" disabled={pagina >= (respuesta?.paginacion.totalPaginas ?? 1)} onClick={() => actualizar({ pagina: String(pagina + 1) })}>Siguiente</button>
          </div>
        </div>
      </section>

      {modal && (
        <div className="modal-overlay show">
          <section className="modal" role="dialog" aria-modal="true">
            <h2>{editando ? "Modificar cliente" : "Nuevo Cliente"}</h2>
            <form onSubmit={guardar}>
              {[
                ["nombre", "Nombre Completo *", "text", 100, "Escribe el nombre y apellido del cliente"],
                ["correo", "Correo *", "email", 100, "correo@ejemplo.com"],
                ["telefono", "Teléfono *", "tel", 30, "Escribe el numero de teléfono"],
                ["direccion", "Dirección y Referencia *", "text", 150, "Avenida Las Magnolias..."],
              ].map(([campo, etiqueta, tipo, max, ph]) => (
                <div className={`mf ${errores[campo] ? "has-error" : ""}`} key={campo}>
                  <label>{etiqueta}</label>
                  <input type={tipo} maxLength={Number(max)} placeholder={ph} value={form[campo as keyof FormCliente]} onChange={(e) => setForm({ ...form, [campo]: e.target.value })} />
                  <div className="err">{errores[campo]}</div>
                </div>
              ))}
              <div className={`mf ${errores.observaciones ? "has-error" : ""}`}>
                <label>Observaciones (opcional)</label>
                <textarea maxLength={255} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} />
                <div className="err">{errores.observaciones}</div>
              </div>
              <div className="m-actions">
                <button type="button" className="mbtn cancel" onClick={() => setModal(false)}>Cancelar</button>
                <button type="submit" className="mbtn ok" disabled={guardando}>{guardando ? "Guardando..." : "Guardar cliente"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {verCliente && (
        <div className="modal-overlay show">
          <section className="modal sm" role="dialog" aria-modal="true">
            <h2>{verCliente.nombre}</h2>
            <ul className="info-list">
              <li><span>Correo:</span> <strong>{verCliente.correo}</strong></li>
              <li><span>Teléfono:</span> <strong>{verCliente.telefono}</strong></li>
              <li><span>Dirección:</span> <strong>{verCliente.direccion}</strong></li>
              <li><span>Observaciones:</span> <strong>{verCliente.observaciones || "Ninguna"}</strong></li>
            </ul>
            <div className="m-actions">
              <Link href={`/paquetes?q=${encodeURIComponent(verCliente.correo)}`} className="mbtn slate">Ver sus paquetes</Link>
              <button className="mbtn ok" onClick={() => setVerCliente(null)}>Entendido</button>
            </div>
          </section>
        </div>
      )}

      {eliminando && (
        <div className="modal-overlay show">
          <section className="modal sm" role="alertdialog" aria-modal="true">
            <div className="m-icon" style={{ background: '#4b1820', color: '#fca5a5' }}><span style={{ fontSize: 24 }}>!</span></div>
            <h2>Confirmar eliminación</h2>
            <p>¿Eliminar {eliminando.length} cliente(s)?<br/><br/>Si alguno tiene paquetes asociados, el backend rechazará la operación completa.</p>
            <div className="m-actions">
              <button className="mbtn cancel" onClick={() => setEliminando(null)}>Cancelar</button>
              <button className="mbtn ok" disabled={guardando} onClick={() => void eliminar()}>{guardando ? "Eliminando..." : "Confirmar eliminación"}</button>
            </div>
          </section>
        </div>
      )}

      <Notice notice={aviso.notice} onDismiss={aviso.clear} />
    </div>
  );
}

export default function ClientesPage() {
  return (
    <Suspense fallback={<p>Cargando clientes...</p>}>
      <ClientesContenido />
    </Suspense>
  );
}