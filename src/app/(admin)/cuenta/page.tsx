
"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { apiPost } from "@/lib/api";
import GlobalSearch from "@/components/layout/GlobalSearch";
import { Notice, useNotice } from "@/components/ui/Notice";

export default function CuentaPage() {
  const aviso = useNotice();

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");

  const [mostrarActual, setMostrarActual] = useState(false);
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);

  const [ocupado, setOcupado] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (ocupado) return;

    if (!actual || !nueva || !confirmar) {
      aviso.error(new Error("Completa todos los campos."));
      return;
    }

    if (nueva.length < 10 || nueva.length > 128) {
      aviso.error(
        new Error(
          "La contraseña nueva debe tener entre 10 y 128 caracteres."
        )
      );
      return;
    }

    if (nueva !== confirmar) {
      aviso.error(
        new Error("Las contraseñas nuevas no coinciden.")
      );
      return;
    }

    if (actual === nueva) {
      aviso.error(
        new Error(
          "La contraseña nueva debe ser diferente de la actual."
        )
      );
      return;
    }

    setOcupado(true);

    try {
      const respuesta = await apiPost<{ mensaje: string }>(
        "/auth/cambiar-contrasena",
        {
          contrasenaActual: actual,
          contrasenaNueva: nueva,
        }
      );

      aviso.success(
        respuesta.mensaje || "Contraseña actualizada correctamente."
      );

      setActual("");
      setNueva("");
      setConfirmar("");

      setMostrarActual(false);
      setMostrarNueva(false);
      setMostrarConfirmar(false);
    } catch (error) {
      aviso.error(error);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="salvy-clients-prototype">
      <header className="page-header">
        <h1 className="page-title">Mi Cuenta</h1>
        <div className="search-box-wrapper">
                                  <GlobalSearch />
                                </div>
      </header>

      <section className="account-panel">
        <div className="account-card">
          <div className="account-card-header">
            <div className="account-header-icon">
              <ShieldCheck size={24} strokeWidth={1.8} />
            </div>

            <div>
              <h2>Seguridad de la cuenta</h2>
              <p>
                Actualiza tu contraseña para mantener protegida
                tu cuenta de SalvyBox Express.
              </p>
            </div>
          </div>

          <div className="account-divider" />

          <form onSubmit={enviar} className="account-form">
            <div className="account-section-title">
              <LockKeyhole size={18} />
              <span>Cambiar contraseña</span>
            </div>

            <div className="account-field">
              <label htmlFor="contrasena-actual">
                Contraseña actual
              </label>

              <div className="account-input-wrapper">
                <input
                  id="contrasena-actual"
                  type={mostrarActual ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={actual}
                  disabled={ocupado}
                  placeholder="Ingresa tu contraseña actual"
                  onChange={(e) => setActual(e.target.value)}
                />

                <button
                  type="button"
                  className="account-toggle-password"
                  onClick={() => setMostrarActual(!mostrarActual)}
                  aria-label={
                    mostrarActual
                      ? "Ocultar contraseña actual"
                      : "Mostrar contraseña actual"
                  }
                  aria-pressed={mostrarActual}
                >
                  {mostrarActual ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            <div className="account-field">
              <label htmlFor="contrasena-nueva">
                Nueva contraseña
              </label>

              <div className="account-input-wrapper">
                <input
                  id="contrasena-nueva"
                  type={mostrarNueva ? "text" : "password"}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={nueva}
                  disabled={ocupado}
                  placeholder="Ingresa la nueva contraseña"
                  onChange={(e) => setNueva(e.target.value)}
                />

                <button
                  type="button"
                  className="account-toggle-password"
                  onClick={() => setMostrarNueva(!mostrarNueva)}
                  aria-label={
                    mostrarNueva
                      ? "Ocultar contraseña nueva"
                      : "Mostrar contraseña nueva"
                  }
                  aria-pressed={mostrarNueva}
                >
                  {mostrarNueva ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>

              <span className="account-hint">
                Debe tener entre 10 y 128 caracteres.
              </span>
            </div>

            <div className="account-field">
              <label htmlFor="confirmar-contrasena">
                Confirmar nueva contraseña
              </label>

              <div className="account-input-wrapper">
                <input
                  id="confirmar-contrasena"
                  type={mostrarConfirmar ? "text" : "password"}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmar}
                  disabled={ocupado}
                  placeholder="Repite la nueva contraseña"
                  onChange={(e) => setConfirmar(e.target.value)}
                />

                <button
                  type="button"
                  className="account-toggle-password"
                  onClick={() =>
                    setMostrarConfirmar(!mostrarConfirmar)
                  }
                  aria-label={
                    mostrarConfirmar
                      ? "Ocultar confirmación"
                      : "Mostrar confirmación"
                  }
                  aria-pressed={mostrarConfirmar}
                >
                  {mostrarConfirmar ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            <div className="account-form-actions">
              <button
                type="submit"
                className="btn btn-add account-submit"
                disabled={ocupado}
              >
                <LockKeyhole size={17} />

                {ocupado
                  ? "Guardando cambios..."
                  : "Guardar contraseña"}
              </button>
            </div>
          </form>
        </div>
      </section>

      <Notice
        notice={aviso.notice}
        onDismiss={aviso.clear}
      />

      <style jsx>{`
        .salvy-account-prototype {
          width: 100%;
          min-width: 0;
        }

        .salvy-account-prototype .page-header {
          display: flex;
          align-items: center;
          margin-bottom: 24px;
        }

        .salvy-account-prototype .page-title {
          margin: 0;
          font-size: 36px;
          line-height: 1.2;
          font-weight: 700;
          color: #003bef;
        }

        .account-panel {
          width: 100%;
          padding: 24px;
          border-radius: 22px;
          background: #f8fafc;
        }

        .account-card {
          width: min(100%, 680px);
          padding: 28px 30px;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
        }

        .account-card-header {
          display: flex;
          align-items: flex-start;
          gap: 15px;
        }

        .account-header-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 48px;
          height: 48px;
          border-radius: 12px;
          background: #eaf0ff;
          color: #003bef;
        }

        .account-card-header h2 {
          margin: 0 0 7px;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
        }

        .account-card-header p {
          margin: 0;
          color: #64748b;
          font-size: 13.5px;
          line-height: 1.6;
        }

        .account-divider {
          height: 1px;
          background: #e2e8f0;
          margin: 25px 0;
        }

        .account-form {
          display: flex;
          flex-direction: column;
          gap: 19px;
        }

        .account-section-title {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 1px;
          color: #111827;
          font-size: 15px;
          font-weight: 700;
        }

        .account-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
          max-width: 520px;
        }

        .account-field label {
          font-size: 13px;
          font-weight: 600;
          color: #334155;
        }

        .account-input-wrapper {
          display: flex;
          align-items: center;
          position: relative;
          width: 100%;
        }

        .account-input-wrapper input {
          width: 100%;
          min-height: 44px;
          padding: 0 48px 0 15px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          outline: none;
          background: #f2f4f8;
          color: #111827;
          font-size: 13.5px;
          transition: border-color 0.15s, box-shadow 0.15s;
        }

        .account-input-wrapper input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
        }

        .account-input-wrapper input:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .account-toggle-password {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          padding: 0;
          border: none;
          background: transparent;
          color: #64748b;
          cursor: pointer;
        }

        .account-toggle-password:hover {
          color: #003bef;
        }

        .account-hint {
          color: #94a3b8;
          font-size: 12px;
        }

        .account-form-actions {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          margin-top: 7px;
        }

        .account-submit {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 43px;
          padding: 0 22px;
          font-size: 13.5px;
          font-weight: 600;
        }

        .account-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .salvy-account-prototype .page-title {
            font-size: 28px;
          }

          .account-panel {
            padding: 15px;
          }

          .account-card {
            padding: 22px 18px;
          }

          .account-card-header {
            gap: 12px;
          }

          .account-card-header h2 {
            font-size: 18px;
          }
        }

        @media (max-width: 480px) {
          .salvy-account-prototype .page-title {
            font-size: 25px;
          }

          .account-form-actions {
            width: 100%;
          }

          .account-submit {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
