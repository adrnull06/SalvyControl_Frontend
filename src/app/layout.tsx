
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthProvider } from "@/contexts/AuthContext";

import "./globals.css";


export const metadata: Metadata = {
  title: "SalvyBox Express",
  description:
    "Sistema de administración, logística y rastreo de SalvyBox Express",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
