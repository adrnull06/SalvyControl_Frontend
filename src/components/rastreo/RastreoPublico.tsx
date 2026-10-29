
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { api, ApiError } from "@/lib/api";
import { fechaCorta, fechaHora } from "@/lib/formatters";

type Etapa = {
  estado: string;
  completada: boolean;
  actual: boolean;
  fecha: string | null;
};

type Rastreo = {
  codigoRastreo: string;
  estadoActual: string;
  pesoLibras: string;
  ruta: {
    origen: string;
    destino: string;
  } | null;
  fechaEstimadaLlegada: string | null;
  etapas: Etapa[];
};

type Props = {
  codigoInicial?: string;
};

const ETAPAS = [
  "Recibido",
  "En tránsito",
  "En aduana",
  "Listo para entregar",
  "Entregado",
];

const TELEFONO =
  process.env.NEXT_PUBLIC_SALVYBOX_TELEFONO || "";

const WHATSAPP =
  process.env.NEXT_PUBLIC_SALVYBOX_WHATSAPP || "";

function fechaEtapa(fecha: string | null): string {
  return fecha ? fechaCorta(fecha) : "Pendiente";
}

function normalizarTelefono(numero: string): string {
  return numero.replace(/[^0-9]/g, "");
}

export default function RastreoPublico({
  codigoInicial = "",
}: Props) {
  const router = useRouter();

  const [codigo, setCodigo] = useState(codigoInicial);
  const [resultado, setResultado] = useState<Rastreo | null>(
    null
  );
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const tieneCodigo = codigoInicial.trim().length > 0;

  // =========================================
  // CONSULTAR RASTREO
  // =========================================

  useEffect(() => {
    setCodigo(codigoInicial);
    setResultado(null);
    setError("");

    const valor = codigoInicial.trim();

    if (!valor) {
      setCargando(false);
      return;
    }

    const controlador = new AbortController();
    let activo = true;

    async function consultar() {
      setCargando(true);

      try {
        const datos = await api<Rastreo>(
          `/rastreo/${encodeURIComponent(valor)}`,
          { signal: controlador.signal }
        );

        if (activo && !controlador.signal.aborted) {
          setResultado(datos);
        }
      } catch (err) {
        if (!activo || controlador.signal.aborted) {
          return;
        }

        if (err instanceof ApiError) {
          setError(
            err.status === 404
              ? "No encontramos el paquete. Revisa que el código esté bien escrito."
              : err.message
          );
        } else {
          setError(
            "No se pudo consultar el paquete. Intenta nuevamente."
          );
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    void consultar();

    return () => {
      activo = false;
      controlador.abort();
    };
  }, [codigoInicial]);

  // =========================================
  // ENVIAR CÓDIGO
  // =========================================

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const valor = codigo.trim();

    if (!valor || cargando) return;

    router.push(
      `/rastreo/${encodeURIComponent(valor)}`
    );
  }

  // =========================================
  // ETAPAS
  // =========================================

  const etapas = ETAPAS.map((nombre) => {
    const encontrada = resultado?.etapas.find(
      (etapa) =>
        etapa.estado.toLocaleLowerCase("es") ===
        nombre.toLocaleLowerCase("es")
    );

    return {
      estado: nombre,
      completada: encontrada?.completada ?? false,
      actual: encontrada?.actual ?? false,
      fecha: encontrada?.fecha ?? null,
    };
  });

  // =========================================
  // VISTA 1: CONSULTAR PAQUETE
  // =========================================

  if (!tieneCodigo) {
    return (
      <main className="sbx-tracking-entry">
        <section className="sbx-tracking-entry-left">
          <div
            className="sbx-tracking-placeholder"
            role="img"
            aria-label="Imagen decorativa"
          />
        </section>

        <section className="sbx-tracking-entry-right">
          <form
            className="sbx-tracking-entry-form"
            onSubmit={buscar}
          >
            <div className="sbx-tracking-entry-logo">
              <Image
                src="/assets/logo-light.png"
                alt="Salvy Box Express"
                width={190}
                height={120}
                priority
                style={{
                  width: 190,
                  height: "auto",
                  objectFit: "contain",
                }}
              />
            </div>

            <h1>Ver mi Paquete</h1>

            <div className="sbx-tracking-entry-field">
              <label htmlFor="codigo-rastreo">
                Código de Rastreo
              </label>

              <input
                id="codigo-rastreo"
                type="search"
                required
                maxLength={50}
                value={codigo}
                placeholder="Ingresa el código de rastreo del paquete"
                onChange={(evento) =>
                  setCodigo(evento.target.value)
                }
              />
            </div>

            <p className="sbx-tracking-entry-helper">
              ¿Eres administrador?{" "}
              <Link href="/login">
                Iniciar sesión
              </Link>
            </p>

            <button
              className="sbx-tracking-entry-submit"
              type="submit"
              disabled={cargando}
            >
              Ver Estado del Paquete
            </button>
          </form>
        </section>

        <style jsx global>{`
          .sbx-tracking-entry {
            display: grid;
            grid-template-columns: 1fr 1fr;
            min-height: 100dvh;
            width: 100%;
            background: #fff;
          }

          .sbx-tracking-entry-left {
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 0;
            min-height: 100dvh;
            background: #dfe3e8;
          }

          .sbx-tracking-placeholder {
            width: min(58%, 500px);
            aspect-ratio: 1;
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
              ),
              #f3f5fa;
          }

          .sbx-tracking-entry-right {
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 0;
            min-height: 100dvh;
            padding: 30px clamp(28px, 5vw, 85px);
            background: #fff;
          }

          .sbx-tracking-entry-form {
            width: 100%;
            max-width: 625px;
            display: flex;
            flex-direction: column;
          }

          .sbx-tracking-entry-logo {
            display: flex;
            justify-content: center;
            margin-bottom: 20px;
          }

          .sbx-tracking-entry-form h1 {
            margin: 0 0 62px;
            text-align: center;
            color: #030712;
            font-size: 36px;
            line-height: 1.2;
            font-weight: 700;
          }

          .sbx-tracking-entry-field {
            display: flex;
            flex-direction: column;
            gap: 13px;
          }

          .sbx-tracking-entry-field label {
            font-size: 18px;
            color: #64748b;
          }

          .sbx-tracking-entry-field input {
            display: block;
            width: 100%;
            height: 72px;
            padding: 0 42px;
            border: 1px solid transparent;
            border-radius: 17px;
            outline: none;
            background: #dfe3e8;
            color: #111827;
            font-size: 17px;
          }

          .sbx-tracking-entry-field input::placeholder {
            color: #8794a8;
          }

          .sbx-tracking-entry-field input:focus {
            border-color: #003bef;
            box-shadow: 0 0 0 3px rgba(0, 59, 239, .12);
          }

          .sbx-tracking-entry-helper {
            margin: 19px 0 50px;
            color: #64748b;
            font-size: 16px;
          }

          .sbx-tracking-entry-helper a {
            color: #f5a000;
            font-weight: 600;
            text-decoration: none;
          }

          .sbx-tracking-entry-submit {
            min-height: 66px;
            width: 100%;
            padding: 10px 18px;
            border: 0;
            border-radius: 9px;
            background: #003bef;
            color: white;
            font-size: 22px;
            cursor: pointer;
          }

          .sbx-tracking-entry-submit:hover {
            background: #0243c5;
          }

          @media (max-width: 1050px) {
            .sbx-tracking-entry-right {
              padding: 25px;
            }

            .sbx-tracking-entry-field input {
              height: 62px;
              padding: 0 22px;
              font-size: 15px;
            }

            .sbx-tracking-entry-form h1 {
              margin-bottom: 38px;
              font-size: 31px;
            }

            .sbx-tracking-entry-helper {
              margin-bottom: 32px;
            }
          }

          @media (max-width: 768px) {
            .sbx-tracking-entry {
              grid-template-columns: 1fr;
            }

            .sbx-tracking-entry-left {
              display: none;
            }

            .sbx-tracking-entry-right {
              min-height: 100dvh;
              padding: 30px 22px;
            }

            .sbx-tracking-entry-form {
              max-width: 490px;
            }

            .sbx-tracking-entry-field input {
              height: 58px;
            }

            .sbx-tracking-entry-submit {
              min-height: 58px;
              font-size: 18px;
            }
          }
        `}</style>
      </main>
    );
  }

 
  return (
    <main className="sbx-tracking-result">
      {/* ENCABEZADO */}
      <header className="sbx-tracking-header">
        <Link
          href="/rastreo"
          className="sbx-tracking-header-logo"
          aria-label="Volver al rastreo"
        >
          <Image
            src="/assets/logo-light.png"
            alt="Salvy Box Express"
            width={100}
            height={72}
            priority
            style={{
              width: 100,
              height: "auto",
              objectFit: "contain",
            }}
          />
        </Link>

        <div className="sbx-tracking-header-center">
          <h1>Seguimiento de Envío</h1>
          <p>Consulta el estado de tu paquete.</p>
        </div>

        <Link
          href="/rastreo"
          className="sbx-tracking-back"
        >
          Regresar al Inicio
        </Link>
      </header>

      {/* CUERPO */}
      <div className="sbx-tracking-content">
        {cargando && (
          <section
            className="sbx-tracking-card"
            role="status"
          >
            <p>Consultando información del paquete...</p>
          </section>
        )}

        {error && (
          <section className="sbx-tracking-card">
            <p
              className="sbx-tracking-error"
              role="alert"
            >
              {error}
            </p>

            <Link
              href="/rastreo"
              className="sbx-tracking-retry"
            >
              Consultar otro código
            </Link>
          </section>
        )}

        {resultado && !cargando && (
          <>
            {/* TARJETA DE PROGRESO */}
            <section className="sbx-tracking-card sbx-progress-card">
              <div className="sbx-progress-heading">
                <span>CÓDIGO DE PAQUETE</span>
                <h2>{resultado.codigoRastreo}</h2>
              </div>

              <div className="sbx-progress-divider" />

              <ol className="sbx-progress-steps">
                {etapas.map((etapa, indice) => (
                  <li
                    key={etapa.estado}
                    className={[
                      "sbx-progress-step",
                      etapa.completada
                        ? "is-complete"
                        : "",
                      etapa.actual
                        ? "is-current"
                        : "",
                    ].join(" ")}
                    aria-current={
                      etapa.actual ? "step" : undefined
                    }
                  >
                    <div className="sbx-progress-indicator">
                      <span className="sbx-progress-circle">
                        {etapa.completada
                          ? "✓"
                          : "●"}
                      </span>

                      {indice < etapas.length - 1 && (
                        <span
                          className="sbx-progress-connector"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <strong>{etapa.estado}</strong>
                    <small>
                      {fechaEtapa(etapa.fecha)}
                    </small>
                  </li>
                ))}
              </ol>
            </section>

            {/* DETALLES DEL ENVÍO */}
            <section className="sbx-tracking-card sbx-details-card">
              <h2>Detalles del Envío</h2>

              <div className="sbx-details-grid">
                <div className="sbx-detail-item">
                  <span>ORIGEN</span>
                  <strong>
                    {resultado.ruta?.origen ||
                      "Por asignar"}
                  </strong>
                </div>

                <div className="sbx-detail-item">
                  <span>DESTINO</span>
                  <strong>
                    {resultado.ruta?.destino ||
                      "Por asignar"}
                  </strong>
                </div>

                <div className="sbx-detail-item">
                  <span>PESO</span>
                  <strong>
                    {resultado.pesoLibras} lb
                  </strong>
                </div>

                <div className="sbx-detail-item sbx-detail-date">
                  <span>
                    FECHA ESTIMADA DE LLEGADA DE LA RUTA
                    ASIGNADA
                  </span>

                  <strong>
                    {resultado.fechaEstimadaLlegada
                      ? fechaCorta(
                          resultado.fechaEstimadaLlegada
                        )
                      : "Por definir"}
                  </strong>
                </div>
              </div>
            </section>

            
{/* INFORMACIÓN DE CONTACTO */}
<section className="sbx-tracking-card sbx-contact-card">
  <h2>Información para consultar a los proveedores</h2>

  <p>
    ¿Alguna duda con tu paquete? Consulta con nosotros
    para más información.
  </p>

  <div className="sbx-contact-grid">
    {/* TELÉFONO */}
    <div className="sbx-detail-item">
      <span>TELÉFONO</span>

      <a href="tel:+50322221111">
        (503) 2222-1111
      </a>
    </div>

    {/* WHATSAPP */}
    <div className="sbx-detail-item">
      <span>WHATSAPP</span>

      <a
        href={`https://wa.me/50363170231?text=${encodeURIComponent(
          `Hola, quisiera consultar el estado de mi paquete ${resultado.codigoRastreo}.`
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Consultar paquete por WhatsApp"
      >
        (503) 6317-0231
      </a>
    </div>
  </div>
</section>

            {/* ELEMENTOS GRÁFICOS DEL PROTOTIPO */}
            <div
              className="sbx-tracking-graphics"
              aria-hidden="true"
            >
              <div className="sbx-tracking-graphic">
                <div className="sbx-tracking-graphic-placeholder" />
              </div>

              <div className="sbx-tracking-graphic">
                <div className="sbx-tracking-graphic-placeholder" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* ESTILOS EXCLUSIVOS DEL SEGUIMIENTO */}
      <style jsx global>{`
        .sbx-tracking-result {
          min-height: 100dvh;
          width: 100%;
          background: #f8fafc;
          color: #0f172a;
        }

        .sbx-tracking-header {
          position: relative;
          min-height: 120px;
          display: grid;
          grid-template-columns: 150px 1fr 190px;
          gap: 20px;
          align-items: center;
          padding: 17px 3%;
          background: #fff;
          border-bottom: 1px solid #e2e8f0;
        }

        .sbx-tracking-header-logo {
          display: inline-flex;
          align-items: center;
          justify-content: flex-start;
          width: fit-content;
        }

        .sbx-tracking-header-center {
          text-align: center;
        }

        .sbx-tracking-header-center h1 {
          margin: 0 0 5px;
          color: #003bef;
          font-size: 34px;
          font-weight: 700;
          line-height: 1.2;
        }

        .sbx-tracking-header-center p {
          margin: 0;
          color: #64748b;
          font-size: 17px;
        }

        .sbx-tracking-back,
        .sbx-tracking-retry {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          min-height: 45px;
          padding: 0 20px;
          border-radius: 9px;
          background: #2563eb;
          color: #fff;
          font-size: 14px;
          font-weight: 600;
          white-space: nowrap;
        }

        .sbx-tracking-back:hover,
        .sbx-tracking-retry:hover {
          background: #1d4ed8;
        }

        .sbx-tracking-content {
          width: min(100% - 40px, 1120px);
          margin: 46px auto 70px;
          display: flex;
          flex-direction: column;
          gap: 46px;
        }

        .sbx-tracking-card {
          width: 100%;
          padding: 38px 40px;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 24px;
          box-shadow: 0 12px 30px rgba(15, 23, 42, .05);
        }

        .sbx-progress-heading span,
        .sbx-detail-item > span {
          display: block;
          margin-bottom: 10px;
          color: #64748b;
          font-size: 12px;
          font-weight: 600;
        }

        .sbx-progress-heading h2 {
          margin: 0;
          color: #14213b;
          font-size: 30px;
          font-weight: 700;
        }

        .sbx-progress-divider {
          height: 1px;
          background: #e2e8f0;
          margin: 38px 0 40px;
        }

        .sbx-progress-steps {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          list-style: none;
          margin: 0;
          padding: 0 28px;
        }

        .sbx-progress-step {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          min-width: 0;
          color: #64748b;
        }

        .sbx-progress-indicator {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          margin-bottom: 13px;
        }

        .sbx-progress-circle {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border: 2px solid #cbd5e1;
          border-radius: 50%;
          background: #e2e8f0;
          color: #94a3b8;
          font-size: 15px;
          font-weight: 700;
        }

        .sbx-progress-connector {
          position: absolute;
          z-index: 0;
          top: 50%;
          left: calc(50% + 20px);
          width: calc(100% - 40px);
          border-top: 3px dotted #cbd5e1;
          transform: translateY(-50%);
        }

        .sbx-progress-step.is-complete
          .sbx-progress-circle {
          background: #10b981;
          border-color: #10b981;
          color: #fff;
        }

        .sbx-progress-step.is-complete
          .sbx-progress-connector {
          border-color: #10b981;
        }

        .sbx-progress-step.is-current
          .sbx-progress-circle {
          border-color: #2563eb;
          background: #dbeafe;
          color: #2563eb;
        }

        .sbx-progress-step strong {
          display: block;
          color: #64748b;
          font-size: 14px;
          font-weight: 700;
          line-height: 1.35;
        }

        .sbx-progress-step.is-complete strong,
        .sbx-progress-step.is-current strong {
          color: #0f172a;
        }

        .sbx-progress-step small {
          display: block;
          margin-top: 7px;
          color: #64748b;
          font-size: 12px;
          line-height: 1.4;
        }

        .sbx-details-card h2,
        .sbx-contact-card h2 {
          margin: 0 0 25px;
          font-size: 23px;
          font-weight: 700;
          color: #0f172a;
        }

        .sbx-details-grid {
          display: grid;
          grid-template-columns: 1.25fr 1.25fr .7fr;
          gap: 32px;
        }

        .sbx-detail-item {
          min-width: 0;
        }

        .sbx-detail-item strong,
        .sbx-detail-item a {
          display: block;
          color: #14213b;
          font-size: 19px;
          font-weight: 700;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .sbx-detail-date {
          grid-column: 1 / -1;
        }

        .sbx-contact-card p {
          margin: -15px 0 25px;
          color: #64748b;
          font-size: 15px;
          line-height: 1.5;
        }

        .sbx-contact-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
        }

        .sbx-contact-grid a {
          text-decoration: none;
        }

        .sbx-contact-grid a:hover {
          color: #2563eb;
          text-decoration: underline;
        }

        .sbx-contact-card .sbx-contact-unavailable {
          margin: 0;
          color: #64748b;
          font-size: 13px;
        }

        .sbx-tracking-error {
          color: #b91c1c;
          font-size: 14px;
          margin-bottom: 18px;
        }

        .sbx-tracking-graphics {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .sbx-tracking-graphic {
          height: 255px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #dfe3e8;
        }

        .sbx-tracking-graphic-placeholder {
          width: 165px;
          height: 165px;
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
            ),
            #f3f5fa;
        }

        @media (max-width: 900px) {
          .sbx-tracking-header {
            grid-template-columns: 100px 1fr;
          }

          .sbx-tracking-header-center h1 {
            font-size: 26px;
          }

          .sbx-tracking-back {
            grid-column: 1 / -1;
            justify-self: center;
          }

          .sbx-tracking-content {
            margin-top: 28px;
            gap: 25px;
          }

          .sbx-tracking-card {
            padding: 26px;
          }

          .sbx-progress-steps {
            padding: 0;
          }

          .sbx-details-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .sbx-detail-date {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 600px) {
          .sbx-tracking-header {
            grid-template-columns: 1fr;
            justify-items: center;
            gap: 12px;
            padding: 20px 16px;
          }

          .sbx-tracking-header-center h1 {
            font-size: 24px;
          }

          .sbx-tracking-header-center p {
            font-size: 14px;
          }

          .sbx-tracking-back {
            grid-column: auto;
          }

          .sbx-tracking-content {
            width: min(100% - 24px, 1120px);
            gap: 18px;
          }

          .sbx-tracking-card {
            padding: 23px 19px;
            border-radius: 16px;
          }

          .sbx-progress-heading h2 {
            font-size: 24px;
          }

          .sbx-progress-steps {
            display: flex;
            flex-direction: column;
            gap: 0;
            align-items: stretch;
          }

          .sbx-progress-step {
            display: grid;
            grid-template-columns: 40px 1fr;
            grid-template-rows: auto auto;
            column-gap: 15px;
            align-items: center;
            text-align: left;
            min-height: 78px;
          }

          .sbx-progress-indicator {
            grid-row: 1 / 3;
            grid-column: 1;
            margin: 0;
            height: 100%;
          }

          .sbx-progress-connector {
            top: 50%;
            left: auto;
            right: 50%;
            width: 3px;
            height: calc(100% - 40px);
            border-top: 0;
            border-left: 3px dotted #cbd5e1;
            transform: translateY(20px) translateX(50%);
          }

          .sbx-progress-step strong {
            align-self: end;
            grid-column: 2;
            font-size: 14px;
          }

          .sbx-progress-step small {
            align-self: start;
            grid-column: 2;
          }

          .sbx-details-grid,
          .sbx-contact-grid,
          .sbx-tracking-graphics {
            grid-template-columns: 1fr;
            gap: 22px;
          }

          .sbx-detail-date {
            grid-column: auto;
          }

          .sbx-details-card h2,
          .sbx-contact-card h2 {
            font-size: 20px;
          }

          .sbx-detail-item strong,
          .sbx-detail-item a {
            font-size: 17px;
          }

          .sbx-tracking-graphic {
            height: 190px;
          }
        }
      `}</style>
    </main>
  );
}
