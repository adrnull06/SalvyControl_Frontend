
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { iniciar, usuario, cargando } = useAuth();

  const [nombre, setNombre] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!cargando && usuario) {
      router.replace("/dashboard");
    }
  }, [cargando, usuario, router]);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (enviando || cargando) return;

    setError("");
    setEnviando(true);

    try {
      await iniciar(nombre.trim(), contrasena);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar sesión."
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="salvy-login-page">
      {/* COLUMNA IZQUIERDA */}
      <section className="salvy-login-left">
        <div
          className="salvy-login-placeholder"
          role="img"
          aria-label="Imagen decorativa"
        >
          <div className="salvy-login-cross" />
        </div>
      </section>

      {/* COLUMNA DERECHA */}
      <section className="salvy-login-right">
        <form
          className="salvy-login-form"
          onSubmit={enviar}
        >
          {/* LOGOTIPO */}
          <div className="salvy-login-logo">
            <Image
              src="/assets/logo-light.png"
              alt="Salvy Box Express"
              width={190}
              height={120}
              priority
              style={{
                width: "190px",
                height: "auto",
                maxHeight: "145px",
                objectFit: "contain",
              }}
            />
          </div>

          {/* TÍTULO */}
          <h1 className="salvy-login-title">
            Inicio de Sesión
          </h1>

          {/* USUARIO */}
          <div className="salvy-login-field">
            <label htmlFor="login-usuario">
              Usuario
            </label>

            <input
              id="login-usuario"
              type="text"
              autoComplete="username"
              placeholder="Ingresa tu nombre de usuario"
              required
              maxLength={100}
              value={nombre}
              disabled={enviando || cargando}
              onChange={(evento) =>
                setNombre(evento.target.value)
              }
            />
          </div>

          {/* CONTRASEÑA */}
          <div className="salvy-login-field">
            <label htmlFor="login-contrasena">
              Contraseña
            </label>

            <input
              id="login-contrasena"
              type="password"
              autoComplete="current-password"
              placeholder="Ingresa tu Contraseña"
              required
              value={contrasena}
              disabled={enviando || cargando}
              onChange={(evento) =>
                setContrasena(evento.target.value)
              }
            />
          </div>

          {/* ENLACE AL RASTREO */}
          <p className="salvy-login-helper">
            ¿Quieres ver el estado de tu paquete?{" "}
            <Link href="/rastreo">
              Ver estado
            </Link>
          </p>

          {/* ERRORES */}
          {error && (
            <p
              className="salvy-login-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* BOTÓN */}
          <button
            type="submit"
            className="salvy-login-submit"
            disabled={enviando || cargando}
          >
            {enviando
              ? "Ingresando..."
              : cargando
                ? "Verificando sesión..."
                : "Iniciar Sesión"}
          </button>
        </form>
      </section>

      <style jsx>{`
        /* =====================================
           CONTENEDOR PRINCIPAL
           ===================================== */

        .salvy-login-page {
          display: grid;
          grid-template-columns: 50% 50%;
          width: 100%;
          min-height: 100dvh;
          background: #ffffff;
          overflow-x: hidden;
          font-family: "Inter", Arial, sans-serif;
        }

        /* =====================================
           PANEL IZQUIERDO
           ===================================== */

        .salvy-login-left {
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 0;
          min-height: 100dvh;
          background: #dfe3e8;
        }

        .salvy-login-placeholder {
          position: relative;
          width: min(58%, 500px);
          aspect-ratio: 1 / 1;
          background: #f3f5fa;
          overflow: hidden;
        }

        .salvy-login-cross {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(
              45deg,
              transparent 41%,
              #dfe3e8 41%,
              #dfe3e8 59%,
              transparent 59%
            ),
            linear-gradient(
              -45deg,
              transparent 41%,
              #dfe3e8 41%,
              #dfe3e8 59%,
              transparent 59%
            );
        }

        /* =====================================
           PANEL DERECHO
           ===================================== */

        .salvy-login-right {
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 0;
          min-height: 100dvh;
          padding: 28px clamp(28px, 5vw, 88px);
          background: #ffffff;
        }

        .salvy-login-form {
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 625px;
          margin: 0 auto;
        }

        /* =====================================
           LOGO Y TÍTULO
           ===================================== */

        .salvy-login-logo {
          display: flex;
          justify-content: center;
          align-items: center;
          margin-bottom: 16px;
        }

        .salvy-login-title {
          margin: 0 0 40px;
          color: #000000;
          font-size: 35px;
          line-height: 1.2;
          font-weight: 700;
          text-align: center;
          letter-spacing: -0.4px;
        }

        /* =====================================
           CAMPOS
           ===================================== */

        .salvy-login-field {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 27px;
          width: 100%;
        }

        .salvy-login-field label {
          color: #64748b;
          font-size: 18px;
          font-weight: 400;
          line-height: 1.3;
        }

        .salvy-login-field input {
          display: block;
          width: 100%;
          min-width: 0;
          height: 72px;
          padding: 0 44px;
          border: 1px solid transparent;
          border-radius: 17px;
          outline: none;
          background: #dfe3e8;
          color: #111827;
          font-family: inherit;
          font-size: 18px;
          line-height: normal;
          transition:
            border-color 0.15s ease,
            box-shadow 0.15s ease;
        }

        .salvy-login-field input::placeholder {
          color: #8794a8;
          opacity: 1;
        }

        .salvy-login-field input:focus {
          border-color: #003bef;
          box-shadow:
            0 0 0 3px rgba(0, 59, 239, 0.12);
        }

        .salvy-login-field input:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        /* =====================================
           ENLACE RASTREO
           ===================================== */

        .salvy-login-helper {
          margin: -5px 0 43px;
          color: #64748b;
          font-size: 16px;
          line-height: 1.5;
        }

        .salvy-login-helper :global(a) {
          color: #f5a000;
          font-weight: 600;
          text-decoration: none;
        }

        .salvy-login-helper :global(a:hover) {
          text-decoration: underline;
        }

        /* =====================================
           ERROR
           ===================================== */

        .salvy-login-error {
          margin: -20px 0 20px;
          padding: 12px 15px;
          border-radius: 9px;
          border: 1px solid #fecaca;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 13px;
        }

        /* =====================================
           BOTÓN
           ===================================== */

        .salvy-login-submit {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 67px;
          padding: 0 20px;
          border: none;
          border-radius: 9px;
          background: #003bef;
          color: #ffffff;
          font-family: inherit;
          font-size: 22px;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .salvy-login-submit:hover:not(:disabled) {
          background: #0243c5;
        }

        .salvy-login-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        /* =====================================
           PORTÁTILES
           ===================================== */

        @media (max-width: 1200px) {
          .salvy-login-right {
            padding: 28px 35px;
          }

          .salvy-login-form {
            max-width: 560px;
          }

          .salvy-login-title {
            font-size: 31px;
            margin-bottom: 34px;
          }

          .salvy-login-field {
            margin-bottom: 23px;
          }

          .salvy-login-field input {
            height: 62px;
            padding: 0 24px;
            font-size: 16px;
          }

          .salvy-login-helper {
            margin-bottom: 32px;
            font-size: 14px;
          }

          .salvy-login-submit {
            height: 60px;
            font-size: 19px;
          }
        }

        /* =====================================
           PANTALLAS DE POCA ALTURA
           ===================================== */

        @media (min-width: 769px) and (max-height: 800px) {
          .salvy-login-right {
            padding-top: 20px;
            padding-bottom: 20px;
          }

          .salvy-login-logo {
            margin-bottom: 8px;
          }

          .salvy-login-title {
            margin-bottom: 26px;
            font-size: 30px;
          }

          .salvy-login-field {
            margin-bottom: 18px;
            gap: 8px;
          }

          .salvy-login-field input {
            height: 56px;
          }

          .salvy-login-helper {
            margin: 0 0 24px;
          }

          .salvy-login-submit {
            height: 54px;
          }
        }

        /* =====================================
           TABLETAS Y MÓVILES
           ===================================== */

        @media (max-width: 768px) {
          .salvy-login-page {
            grid-template-columns: 1fr;
          }

          .salvy-login-left {
            display: none;
          }

          .salvy-login-right {
            min-height: 100dvh;
            padding: 35px 22px;
          }

          .salvy-login-form {
            max-width: 490px;
          }

          .salvy-login-title {
            font-size: 30px;
            margin-bottom: 38px;
          }

          .salvy-login-field {
            margin-bottom: 25px;
          }

          .salvy-login-field input {
            height: 58px;
            padding: 0 20px;
            font-size: 15px;
            border-radius: 12px;
          }

          .salvy-login-helper {
            margin: 0 0 32px;
            font-size: 13px;
          }

          .salvy-login-submit {
            height: 58px;
            font-size: 18px;
          }
        }

        @media (max-width: 480px) {
          .salvy-login-right {
            padding: 24px 20px;
          }

          .salvy-login-title {
            font-size: 27px;
            margin-bottom: 32px;
          }

          .salvy-login-field label {
            font-size: 15px;
          }

          .salvy-login-field input {
            height: 54px;
            font-size: 14px;
          }
        }
      `}</style>
    </main>
  );
}
