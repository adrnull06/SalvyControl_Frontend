"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Package, Plane, Mail } from "lucide-react";
import { api } from "@/lib/api";
import { Notice, useNotice } from "@/components/ui/Notice";
import GlobalSearch from "@/components/layout/GlobalSearch";

type Reciente = { idPaquete: number; codigoRastreo: string; clienteNombre: string; estado: string; pesoLibras: string; codigoViaje: string | null };
type Estado = { estado: string; total: number; porcentaje: number };
type Viaje = { idViaje: number; codigoViaje: string; ruta: string; origen: string; destino: string; fechaSalida: string; fechaLlegada: string; estado: string; totalPaquetes: number; totalLibras: string; porMetodoEntrega: {metodo:string;total:number}[] };
type Datos = { totalPaquetes: number; viajeReciente: Viaje | null; recientes: Reciente[]; porEstado: Estado[] };

const colores: Record<string,string> = {"Recibido":"#16a34a","En tránsito":"#2563eb","En aduana":"#ea580c","Listo para entregar":"#7c3aed","Entregado":"#10b981"};
const formato = (f: string|null|undefined) => { if (!f) return "—"; const [y,m,d] = f.slice(0,10).split("-"); return `${m}/${d}/${y}`; };

function Donut({ estados }: { estados: Estado[] }) {
  const radius = 62; const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg className="donut" viewBox="0 0 170 170" role="img" aria-label="Distribución de paquetes por estado">
        <circle cx="85" cy="85" r={radius} stroke="#edf2f7" strokeWidth="24" fill="none"/>
        {estados.map(e => { 
          const used = offset; 
          const length = circumference * (e.porcentaje / 100); 
          offset += length; 
          return <circle key={e.estado} cx="85" cy="85" r={radius} fill="none" stroke={colores[e.estado] || "#94a3b8"} strokeWidth="24" strokeDasharray={`${length} ${circumference-length}`} strokeDashoffset={-used} />; 
        })}
      </svg>
    </div>
  );
}

export default function DashboardPage() {
  const [datos,setDatos] = useState<Datos|null>(null);
  const [cargando,setCargando] = useState(true);
  const aviso = useNotice();
  
  const cargar = useCallback(async () => {
    setCargando(true);
    try { setDatos(await api<Datos>("/dashboard")); }
    catch (error) { aviso.error(error); }
    finally { setCargando(false); }
  }, [aviso.error]);

  useEffect(() => {
    void cargar();
    const refresh = () => { if (document.visibilityState === "visible") void cargar(); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [cargar]);

  const v = datos?.viajeReciente;
  const distribucion = datos?.porEstado ?? [];

  return (
    <div className="dash salvy-dashboard-prototype">
      
      {/* HEADER EXACTO AL PROTOTIPO */}
      <header className="sb-page-header">
        <h1 className="sb-title">
          Bienvenido, <span className="sb-title-highlight">Super Admin</span>
        </h1>
        <div className="sb-search-wrapper">
          <GlobalSearch />
        </div>
      </header>

      <div className="sb-content-body">
        
        {/* TARJETAS DE MÉTRICAS */}
        <div className="sb-stat-grid">
          <article className="sb-stat-card">
            <div className="sb-stat-icon ic-blue"><Package size={38} strokeWidth={1.5} /></div>
            <div className="sb-stat-info">
              <div className="sb-stat-label">Paquetes Totales</div>
              <div className="sb-stat-value">{datos?.totalPaquetes ?? "—"}</div>
              <Link className="sb-stat-link" href="/paquetes">Ver detalle</Link>
            </div>
          </article>

          <article className="sb-stat-card">
            <div className="sb-stat-icon ic-violet"><Plane size={38} strokeWidth={1.5} /></div>
            <div className="sb-stat-info">
              <div className="sb-stat-label">Viaje más reciente · Segmento</div>
              <div className="sb-stat-route">{v?.ruta ?? "Sin viajes"}</div>
              <div className="sb-stat-meta">
                {formato(v?.fechaLlegada)} · {v?.totalLibras ?? "0"} lbs · {v?.totalPaquetes ?? "0"} paquetes
              </div>
            </div>
          </article>

          <article className="sb-stat-card">
            <div className="sb-stat-icon ic-amber"><Mail size={38} strokeWidth={1.5} /></div>
            <div className="sb-stat-info">
              <div className="sb-stat-label">Entregas del viaje</div>
              <div className="sb-stat-value">{v?.totalPaquetes ?? "0"} en casa directa</div>
              <div className="sb-stat-meta">
                {v?.porMetodoEntrega.filter(m => m.total > 0).slice(0,4).map(m => `${m.total} ${m.metodo}`).join(" · ") ?? "Sin viaje activo"}
              </div>
            </div>
          </article>
        </div>

        {/* TABLA Y GRÁFICO */}
        <div className="sb-dash-grid">
          <section className="sb-dash-card">
            <h2>Paquetes Recientes</h2>
            <div className="table-wrap">
              <table className="dash-table-prototype">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Cliente</th>
                    <th>Estado</th>
                    <th>Peso</th>
                    <th>Viaje</th>
                  </tr>
                </thead>
                <tbody>
                  {(datos?.recientes ?? []).map(p => (
                    <tr key={p.idPaquete}>
                      <td data-label="Código"><Link href={`/paquetes?q=${encodeURIComponent(p.codigoRastreo)}`} className="sb-link-code">{p.codigoRastreo}</Link></td>
                      <td data-label="Cliente">{p.clienteNombre}</td>
                      <td data-label="Estado"><span className="sb-status" data-status={p.estado}>{p.estado}</span></td>
                      <td data-label="Peso">{p.pesoLibras} lb</td>
                      <td data-label="Viaje">{p.codigoViaje ?? "—"}</td>
                    </tr>
                  ))}
                  {!datos?.recientes.length && (
                    <tr>
                      <td colSpan={5} className="empty-row">
                        {cargando ? "Cargando..." : "Sin paquetes registrados"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="sb-dash-card">
            <h2 style={{textAlign: "center"}}>Paquetes por Estado</h2>
            <Donut estados={distribucion}/>
            <ul className="sb-legend">
              {distribucion.map(e => (
                <li key={e.estado}>
                  <span className="dot" style={{backgroundColor: colores[e.estado] || "#94a3b8"}}/>
                  <span className="name">{e.estado}</span>
                  <span className="val">{e.total} ({e.porcentaje.toFixed(0)}%)</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <Notice notice={aviso.notice} onDismiss={aviso.clear}/>
    </div>
  );
}