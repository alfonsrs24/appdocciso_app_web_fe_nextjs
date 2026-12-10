import type { Metadata } from "next";
import "@/styles/globals.css";
import { AuthProvider } from "@/features/auth/auth-provider";

export const metadata: Metadata = {
  title: "AppDoc AI — Documentación Funcional y Técnica Asistida por IA",
  description:
    "Plataforma SaaS multiusuario para explorar aplicaciones web autorizadas y generar documentación trazable.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
