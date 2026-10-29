"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { api, apiPost, ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { fechaHora } from "@/lib/formatters";
import DataTable from "@/components/ui/DataTable";
import { useListUrl } from "@/components/ui/ListControls";
import GlobalSearch from "@/components/layout/GlobalSearch";
import { Notice, useNotice } from "@/components/ui/Notice";

type Rol = "admin" | "superadmin";
type Estado = "activo" | "inactivo";

type Usuario = {
  idUsuario: number;
  usuario: string;
  rol: Rol;
  estado: Estado;
  fechaCreacion: string;
};

type FormUsuario = {
  usuario: string;
  rol: Rol;
  contrasena: string;
  confirmarContrasena: string;
};

const inicial: FormUsuario = {
  usuario: "",
  rol: "admin",
  contrasena: "",
  confirmarContrasena: "",
};

function UsuariosContenido() {
  const { usuario: sesion } = useAuth();
  const { q, filter, update } = useListUrl();

  const aviso = useNotice();
  const notificarError = aviso.error;
  const notificarExito = aviso.success;

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [busqueda, setBusqueda] = useState(q);

  const [editando, setEditando] =
    useState<Usuario | null>(null);

  const [form, setForm] =
    useState<FormUsuario>({ ...inicial });

  const [abierto, setAbierto] = useState(false);

  const [errores, setErrores] =
    useState<Record<string, string>>({});

  const [cambiarEstado, setCambiarEstado] =
    useState<Usuario | null>(null);

  // ============================================
  // CARGAR USUARIOS
  // ============================================

  const cargar = useCallback(async () => {
    if (sesion?.rol !== "superadmin") {
      setCargando(false);
      return;
    }

    setCargando(true);

    try {
      const parametros = new URLSearchParams({
        q,
        filtro: filter,
      });

      const respuesta = await api<{
        datos: Usuario[];
      }>(`/usuarios?${parametros.toString()}`);

      setUsuarios(respuesta.datos ?? []);
    } catch (error) {
      notificarError(error);
    } finally {
      setCargando(false);
    }
  }, [q, filter, sesion?.rol, notificarError]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    setBusqueda(q);
  }, [q]);

  // ============================================
  // FORMULARIO NUEVO USUARIO
  // ============================================

  function abrirNuevo() {
    if (guardando) return;

    setEditando(null);
    setForm({ ...inicial });
    setErrores({});
    setAbierto(true);
  }

  // ============================================
  // FORMULARIO MODIFICAR USUARIO
  // ============================================

  async function abrirEdicion(id: number) {
    if (guardando) return;

    try {
      const respuesta = await api<{
        usuario: Usuario;
      }>(`/usuarios/${id}`);

      const usuario = respuesta.usuario;

      setEditando(usuario);

      setForm({
        usuario: usuario.usuario,
        rol: usuario.rol,
        contrasena: "",
        confirmarContrasena: "",
      });

      setErrores({});
      setAbierto(true);
    } catch (error) {
      notificarError(error);
    }
  }

  function cerrarFormulario() {
    if (guardando) return;

    setAbierto(false);
    setEditando(null);
    setForm({ ...inicial });
    setErrores({});
  }

  // ============================================
  // GUARDAR USUARIO
  // ============================================

  async function guardar(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (guardando) return;

    const datos = {
      usuario: form.usuario.trim().toLowerCase(),
      rol: form.rol,
      contrasena: form.contrasena,
      confirmarContrasena: form.confirmarContrasena,
    };

    const propios =
      editando?.idUsuario === sesion?.id;

    const nuevosErrores: Record<string, string> = {};

    if (
      !/^[a-z0-9._-]{3,100}$/.test(datos.usuario)
    ) {
      nuevosErrores.usuario =
        "De 3 a 100 caracteres: letras, números, punto, guion o guion bajo.";
    }

    const cambiandoClave =
      datos.contrasena.length > 0 ||
      datos.confirmarContrasena.length > 0;

    if (!editando || cambiandoClave) {
      if (
        datos.contrasena.length < 10 ||
        datos.contrasena.length > 128
      ) {
        nuevosErrores.contrasena =
          "La contraseña debe tener entre 10 y 128 caracteres.";
      }

      if (
        datos.contrasena !==
        datos.confirmarContrasena
      ) {
        nuevosErrores.confirmarContrasena =
          "Las contraseñas no coinciden.";
      }
    }

    if (propios && cambiandoClave) {
      nuevosErrores.contrasena =
        "Cambia tu contraseña desde Mi cuenta.";
    }

    if (
      propios &&
      datos.rol !== "superadmin"
    ) {
      nuevosErrores.rol =
        "No puedes quitarte el rol de superadministrador.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      return;
    }

    setGuardando(true);
    setErrores({});

    let guardado = false;

    try {
      const cuerpo: Record<string, string> = {
        usuario: datos.usuario,
        rol: datos.rol,
      };

      if (!editando || cambiandoClave) {
        cuerpo.contrasena = datos.contrasena;
        cuerpo.confirmarContrasena =
          datos.confirmarContrasena;
      }

      const respuesta = editando
        ? await api<{ mensaje: string }>(
            `/usuarios/${editando.idUsuario}`,
            {
              method: "PATCH",
              body: JSON.stringify(cuerpo),
            }
          )
        : await apiPost<{ mensaje: string }>(
            "/usuarios",
            cuerpo
          );

      notificarExito(
        respuesta.mensaje ||
          "Usuario guardado correctamente."
      );

      guardado = true;
      setAbierto(false);
      setEditando(null);
      setForm({ ...inicial });
    } catch (error) {
      notificarError(error);

      if (error instanceof ApiError) {
        setErrores(
          Object.fromEntries(
            error.detalles
              .filter((detalle) => detalle.campo)
              .map((detalle) => [
                detalle.campo!,
                detalle.mensaje ?? "Dato inválido",
              ])
          )
        );
      }
    } finally {
      setGuardando(false);
    }

    if (guardado) {
      void cargar();
    }
  }

  async function guardarEstado() {
    if (!cambiarEstado || guardando) return;

    if (
      cambiarEstado.idUsuario === sesion?.id
    ) {
      notificarError(
        new Error(
          "No puedes cambiar el estado de tu propia cuenta."
        )
      );
      return;
    }

    setGuardando(true);

    let actualizado = false;

    try {
      const estado: Estado =
        cambiarEstado.estado === "activo"
          ? "inactivo"
          : "activo";

      const respuesta = await api<{
        mensaje: string;
      }>(`/usuarios/${cambiarEstado.idUsuario}`, {
        method: "PATCH",
        body: JSON.stringify({ estado }),
      });

      notificarExito(
        respuesta.mensaje ||
          "Estado actualizado correctamente."
      );

      actualizado = true;
      setCambiarEstado(null);
    } catch (error) {
      notificarError(error);
    } finally {
      setGuardando(false);
    }

    if (actualizado) {
      void cargar();
    }
  }

  if (sesion?.rol !== "superadmin") {
    return (
      <div className="salvy-users-prototype">
        <header className="page-header">
          <h1 className="page-title">
            Control de Usuarios
          </h1>
          <div className="search-box-wrapper">
            <GlobalSearch />
          </div>
        </header>

        <section className="panel">
          <div className="su-access-card">
            <h2>Acceso restringido</h2>

            <p>
              Solo los superadministradores pueden
              gestionar usuarios.
            </p>

            <Link
              href="/dashboard"
              className="btn btn-add"
            >
              Volver al Dashboard
            </Link>
          </div>
        </section>
      </div>
    );
  }


  return (
    <div className="salvy-users-prototype">
      {/* ENCABEZADO */}
      <header className="page-header">
        <h1 className="page-title">
          Control de Usuarios
        </h1>

        {/* AQUÍ ESTÁ EL BUSCADOR A LA PAR DEL TÍTULO */}
        <div className="search-box-wrapper">
          <GlobalSearch />
        </div>

        <button
          type="button"
          className="btn btn-add"
          onClick={abrirNuevo}
          disabled={guardando}
        >
          + Nuevo usuario
        </button>
      </header>

      {/* PANEL PRINCIPAL */}
      <section className="panel">
        {/* FILTROS */}
        <div className="toolbar">
          <div className="tabs">
            {[
              { value: "todos", label: "Todos" },
              { value: "activos", label: "Activos" },
              {
                value: "inactivos",
                label: "Inactivos",
              },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={`tab ${
                  filter === item.value
                    ? "active"
                    : ""
                }`}
                onClick={() =>
                  update({
                    filtro: item.value,
                  })
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          <form
            className="toolbar-end"
            onSubmit={(evento) => {
              evento.preventDefault();
              update({ q: busqueda.trim() });
            }}
          >
            <input
              className="filter-input"
              type="search"
              placeholder="Buscar usuario..."
              value={busqueda}
              onChange={(evento) =>
                setBusqueda(evento.target.value)
              }
            />

            <button
              type="submit"
              className="btn-sm solid-blue"
            >
              Buscar
            </button>
          </form>
        </div>

        {/* TABLA */}
        <DataTable<Usuario>
          rows={usuarios}
          idKey="idUsuario"
          empty={
            cargando
              ? "Cargando usuarios..."
              : "No hay usuarios registrados."
          }
          columns={[
            {
              title: "Nombre de usuario",
              render: (u) => (
                <span className="cell-strong">
                  {u.usuario}
                </span>
              ),
            },
            {
              title: "Rol",
              render: (u) => (
                <span
                  className={`su-role ${
                    u.rol === "superadmin"
                      ? "superadmin"
                      : "admin"
                  }`}
                >
                  {u.rol === "superadmin"
                    ? "Superadministrador"
                    : "Administrador"}
                </span>
              ),
            },
            {
              title: "Estado",
              render: (u) => (
                <span
                  className={`su-status ${
                    u.estado === "activo"
                      ? "active"
                      : "inactive"
                  }`}
                >
                  {u.estado === "activo"
                    ? "Activo"
                    : "Inactivo"}
                </span>
              ),
            },
            {
              title: "Fecha de creación",
              render: (u) => (
                <span className="su-date">
                  {fechaHora(u.fechaCreacion)}
                </span>
              ),
            },
            {
              title: "Acciones",
              render: (u) => (
                <div className="actions">
                  <button
                    type="button"
                    className="btn-sm outline"
                    disabled={guardando}
                    onClick={() =>
                      void abrirEdicion(u.idUsuario)
                    }
                  >
                    Modificar
                  </button>

                  {u.idUsuario !== sesion.id && (
                    <button
                      type="button"
                      className={
                        u.estado === "activo"
                          ? "btn-sm danger"
                          : "btn-sm su-activate"
                      }
                      disabled={guardando}
                      onClick={() =>
                        setCambiarEstado(u)
                      }
                    >
                      {u.estado === "activo"
                        ? "Desactivar"
                        : "Activar"}
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />

        {/* PIE DE TABLA */}
        <div className="list-foot">
          <span className="list-info">
            Mostrando {usuarios.length} usuarios
          </span>
        </div>
      </section>

      {/* ===================================== */}
      {/* FORMULARIO NUEVO / MODIFICAR */}
      {/* ===================================== */}

      {abierto && (
        <div className="modal-overlay show">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="su-modal-title"
          >
            <h2 id="su-modal-title">
              {editando
                ? "Modificar usuario"
                : "Nuevo usuario"}
            </h2>

            <p className="su-modal-subtitle">
              {editando
                ? "Actualiza la información del usuario."
                : "Completa los datos del nuevo usuario."}
            </p>

            <form onSubmit={guardar}>
              {/* NOMBRE DE USUARIO */}
              <div
                className={`mf ${
                  errores.usuario ? "has-error" : ""
                }`}
              >
                <label htmlFor="su-usuario">
                  Nombre de usuario
                </label>

                <input
                  id="su-usuario"
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  pattern="[A-Za-z0-9._-]+"
                  autoComplete="off"
                  value={form.usuario}
                  disabled={guardando}
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      usuario: evento.target.value,
                    }))
                  }
                />

                {errores.usuario && (
                  <small className="su-error" role="alert">
                    {errores.usuario}
                  </small>
                )}
              </div>

              {/* ROL */}
              <div
                className={`mf ${
                  errores.rol ? "has-error" : ""
                }`}
              >
                <label htmlFor="su-rol">Rol</label>

                <select
                  id="su-rol"
                  value={form.rol}
                  disabled={
                    guardando ||
                    editando?.idUsuario === sesion.id
                  }
                  onChange={(evento) =>
                    setForm((actual) => ({
                      ...actual,
                      rol: evento.target.value as Rol,
                    }))
                  }
                >
                  <option value="admin">
                    Administrador
                  </option>

                  <option value="superadmin">
                    Superadministrador
                  </option>
                </select>

                {errores.rol && (
                  <small className="su-error" role="alert">
                    {errores.rol}
                  </small>
                )}
              </div>

              {/* CONTRASEÑAS */}
              {editando?.idUsuario === sesion.id ? (
                <div className="su-info-box">
                  Para cambiar tu propia contraseña
                  utiliza{" "}
                  <Link href="/cuenta">
                    Mi cuenta
                  </Link>
                  .
                </div>
              ) : (
                <>
                  <div
                    className={`mf ${
                      errores.contrasena
                        ? "has-error"
                        : ""
                    }`}
                  >
                    <label htmlFor="su-contrasena">
                      {editando
                        ? "Nueva contraseña (opcional)"
                        : "Contraseña"}
                    </label>

                    <input
                      id="su-contrasena"
                      type="password"
                      minLength={10}
                      maxLength={128}
                      required={!editando}
                      autoComplete="new-password"
                      value={form.contrasena}
                      disabled={guardando}
                      onChange={(evento) =>
                        setForm((actual) => ({
                          ...actual,
                          contrasena:
                            evento.target.value,
                        }))
                      }
                    />

                    {errores.contrasena && (
                      <small
                        className="su-error"
                        role="alert"
                      >
                        {errores.contrasena}
                      </small>
                    )}
                  </div>

                  <div
                    className={`mf ${
                      errores.confirmarContrasena
                        ? "has-error"
                        : ""
                    }`}
                  >
                    <label htmlFor="su-confirmar">
                      Confirmar contraseña
                    </label>

                    <input
                      id="su-confirmar"
                      type="password"
                      minLength={10}
                      maxLength={128}
                      required={!editando}
                      autoComplete="new-password"
                      value={form.confirmarContrasena}
                      disabled={guardando}
                      onChange={(evento) =>
                        setForm((actual) => ({
                          ...actual,
                          confirmarContrasena:
                            evento.target.value,
                        }))
                      }
                    />

                    {errores.confirmarContrasena && (
                      <small
                        className="su-error"
                        role="alert"
                      >
                        {errores.confirmarContrasena}
                      </small>
                    )}
                  </div>
                </>
              )}

              <div className="m-actions">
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
                    : "Guardar usuario"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ===================================== */}
      {/* CONFIRMAR ACTIVACIÓN / DESACTIVACIÓN */}
      {/* ===================================== */}

      {cambiarEstado && (
        <div className="modal-overlay show">
          <section
            className="modal sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="su-confirm-title"
          >
            <h2 id="su-confirm-title">
              {cambiarEstado.estado === "activo"
                ? "Desactivar usuario"
                : "Activar usuario"}
            </h2>

            <p>
              ¿Deseas{" "}
              {cambiarEstado.estado === "activo"
                ? "desactivar"
                : "activar"}{" "}
              la cuenta de{" "}
              <strong>{cambiarEstado.usuario}</strong>?
            </p>

            {cambiarEstado.estado === "activo" && (
              <p className="su-warning-text">
                El usuario no podrá iniciar sesión
                mientras su cuenta permanezca inactiva.
              </p>
            )}

            <div className="m-actions su-center-actions">
              <button
                type="button"
                className="mbtn slate"
                disabled={guardando}
                onClick={() =>
                  setCambiarEstado(null)
                }
              >
                Cancelar
              </button>

              <button
                type="button"
                className={
                  cambiarEstado.estado === "activo"
                    ? "mbtn cancel"
                    : "mbtn ok"
                }
                disabled={guardando}
                onClick={() =>
                  void guardarEstado()
                }
              >
                {guardando
                  ? "Procesando..."
                  : cambiarEstado.estado === "activo"
                    ? "Desactivar"
                    : "Activar"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* NOTIFICACIONES */}
      <Notice
        notice={aviso.notice}
        onDismiss={aviso.clear}
      />

      {/* ESTILOS EXCLUSIVOS DE USUARIOS (INTACTOS) */}
      <style jsx global>{`
        .salvy-users-prototype {
          width: 100%;
          min-width: 0;
        }

        .salvy-users-prototype .page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .salvy-users-prototype .page-title {
          margin: 0;
          color: #003bef;
          font-size: 34px;
          font-weight: 700;
          line-height: 1.2;
        }

        .salvy-users-prototype .page-header .btn-add {
          margin-left: auto;
        }

        .salvy-users-prototype .su-role,
        .salvy-users-prototype .su-status {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 7px;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }

        .salvy-users-prototype .su-role.admin {
          background: #eff6ff;
          color: #2563eb;
        }

        .salvy-users-prototype .su-role.superadmin {
          background: #f3e8ff;
          color: #7c3aed;
        }

        .salvy-users-prototype .su-status.active {
          background: #dcfce7;
          color: #15803d;
        }

        .salvy-users-prototype .su-status.inactive {
          background: #fee2e2;
          color: #b91c1c;
        }

        .salvy-users-prototype .su-date {
          font-size: 13px;
          color: #64748b;
        }

        .salvy-users-prototype .su-activate {
          background: #16a34a;
          border-color: #16a34a;
          color: #fff;
        }

        .salvy-users-prototype .su-activate:hover {
          background: #15803d;
        }

        .salvy-users-prototype .su-modal-subtitle {
          margin: 5px 0 24px;
          color: #b6bfce;
          text-align: center;
          font-size: 13px;
          line-height: 1.5;
        }

        .salvy-users-prototype .su-error {
          display: block;
          margin-top: 6px;
          color: #fca5a5;
          font-size: 12px;
        }

        .salvy-users-prototype .su-info-box {
          padding: 14px;
          margin: 10px 0;
          background: rgba(59, 130, 246, 0.12);
          border: 1px solid rgba(59, 130, 246, 0.25);
          border-radius: 9px;
          color: #cbd5e1;
          font-size: 13px;
        }

        .salvy-users-prototype .su-info-box a {
          color: #93c5fd;
          font-weight: 600;
          text-decoration: underline;
        }

        .salvy-users-prototype .su-warning-text {
          margin-top: 14px !important;
          color: #fbbf24 !important;
        }

        .salvy-users-prototype .su-center-actions {
          justify-content: center;
        }

        @media (max-width: 768px) {
          .salvy-users-prototype .page-title {
            font-size: 27px;
          }

          .salvy-users-prototype .page-header {
            align-items: flex-start;
          }

          .salvy-users-prototype .toolbar {
            flex-direction: column;
            align-items: stretch;
          }

          .salvy-users-prototype .toolbar-end {
            margin-left: 0;
            width: 100%;
          }

          .salvy-users-prototype .filter-input {
            flex: 1;
            min-width: 0;
          }
        }

        @media (max-width: 480px) {
          .salvy-users-prototype .page-title {
            font-size: 24px;
          }

          .salvy-users-prototype .page-header .btn-add {
            width: 100%;
            margin-left: 0;
          }

          .salvy-users-prototype .su-role,
          .salvy-users-prototype .su-status {
            white-space: normal;
          }
        }
      `}</style>
    </div>
  );
}

export default function UsuariosPage() {
  return (
    <Suspense
      fallback={<p>Cargando usuarios...</p>}
    >
      <UsuariosContenido />
    </Suspense>
  );
}