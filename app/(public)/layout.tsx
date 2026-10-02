"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Detecta si el usuario está en cualquier subruta de /autenticacion
  const isAuthPage = pathname?.startsWith("/autenticacion/recuperar_contrasena") || pathname?.startsWith("/autenticacion/peticion_cambio_contrasena");

  if (isAuthPage) {
    return <main>{children}</main>;
  }

  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}