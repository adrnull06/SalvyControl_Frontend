"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, Users, Package, Plane, CircleDollarSign,
  PackageCheck, ClipboardList, Settings, LogOut, Menu,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import GlobalSearch from "@/components/layout/GlobalSearch";

type Props = { children: ReactNode };

const enlaces = [
  { href: "/dashboard", texto: "Dashboard", icono: LayoutDashboard },
  { href: "/clientes", texto: "Clientes", icono: Users },
  { href: "/paquetes", texto: "Paquetes", icono: Package },
  { href: "/viajes", texto: "Viajes", icono: Plane },
  { href: "/pagos", texto: "Pagos", icono: CircleDollarSign },
  { href: "/entregas", texto: "Entregas", icono: PackageCheck },
  { href: "/reportes", texto: "Reportes", icono: ClipboardList },
];

export default function PanelShell({ children }: Props) {
  const { usuario, cargando, salir } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  // Rutas que tienen su propio Header con buscador integrado
  const usaHeaderPropio = ["/dashboard", "/clientes", "/paquetes", "/viajes", "/pagos", "/entregas", "/reportes", "/usuarios", "/cuenta"].includes(pathname);

  useEffect(() => {
    document.body.classList.toggle("nav-open", menuAbierto);
    return () => document.body.classList.remove("nav-open");
  }, [menuAbierto]);

  useEffect(() => { setMenuAbierto(false); }, [pathname]);

  useEffect(() => {
    if (cargando) return;
    if (!usuario) {
      router.replace("/login");
      return;
    }
    if (pathname.startsWith("/usuarios") && usuario.rol !== "superadmin") {
      router.replace("/dashboard");
    }
  }, [cargando, usuario, pathname, router]);

  useEffect(() => {
    if (!menuAbierto) return;
    function cerrar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setMenuAbierto(false);
    }
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [menuAbierto]);

  async function cerrarSesion() {
    if (cerrandoSesion) return;
    setCerrandoSesion(true);
    try { await salir(); } catch (error) { console.error(error); setCerrandoSesion(false); }
  }

  if (cargando) return <main className="sb-loading"><p>Comprobando sesión...</p></main>;
  if (!usuario) return <main className="sb-loading"><p>Redirigiendo...</p></main>;
  if (pathname.startsWith("/usuarios") && usuario.rol !== "superadmin") return null;

  function enlaceActivo(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="app sb-app">
      <button type="button" className="sidebar-backdrop" aria-label="Cerrar menú" aria-hidden={!menuAbierto} tabIndex={menuAbierto ? 0 : -1} onClick={() => setMenuAbierto(false)} />

      <aside id="menu-administrativo" className="sidebar sb-sidebar" aria-label="Navegación administrativa">
        <div className="salvy-sidebar-top sb-sidebar-brand">
          <Link href="/dashboard" onClick={() => setMenuAbierto(false)}>
            <Image src="/assets/logo-dark.png" alt="SalvyBox Express" width={148} height={120} priority className="sb-logo" style={{ width: "auto", height: "auto", maxWidth: "100%" }} />
          </Link>
        </div>

        <nav className="nav-links sb-navigation">
          {enlaces.map(({ href, texto, icono: Icono }) => {
            const activo = enlaceActivo(href);
            return (
              <Link key={href} href={href} className={activo ? "salvy-nav-active" : ""} aria-current={activo ? "page" : undefined} onClick={() => setMenuAbierto(false)}>
                <Icono size={21} strokeWidth={2} />
                <span>{texto}</span>
              </Link>
            );
          })}
          {usuario.rol === "superadmin" && (
            <Link href="/usuarios" className={enlaceActivo("/usuarios") ? "salvy-nav-active" : ""} onClick={() => setMenuAbierto(false)}>
              <Settings size={21} strokeWidth={2} /><span>Control de Usuarios</span>
            </Link>
          )}
          <Link href="/cuenta" className={enlaceActivo("/cuenta") ? "salvy-nav-active" : ""} onClick={() => setMenuAbierto(false)}>
            <Settings size={21} strokeWidth={2} /><span>Mi cuenta</span>
          </Link>
        </nav>

        <div className="salvy-sidebar-footer sb-sidebar-footer">
          <div className="sb-account">
            <strong>{usuario.usuario}</strong>
            <span>{usuario.rol === "superadmin" ? "Superadministrador" : "Administrador"}</span>
          </div>
          <button type="button" className="sb-logout" onClick={() => void cerrarSesion()} disabled={cerrandoSesion}>
            <LogOut size={19} strokeWidth={2} /><span>{cerrandoSesion ? "Cerrando sesión..." : "Cerrar sesión"}</span>
          </button>
        </div>
      </aside>

      <main className="main sb-main">
        <header className={`salvy-topbar sb-topbar ${usaHeaderPropio ? "is-dashboard" : ""}`}>
          <button type="button" className="salvy-menu-toggle sb-menu-toggle" onClick={() => setMenuAbierto(!menuAbierto)}>
            <Menu size={24} />
          </button>
          {!usaHeaderPropio && <GlobalSearch />}
        </header>

        <div className="layout-content sb-content">
          {children}
        </div>
      </main>
    </div>
  );
}