import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Arreo | Tu campo. Tu ganado. Todo conectado.",
  description:
    "Organiza tu hato, registra pesajes y actividades, y consulta los datos de tu granja con Arreo. Gestión ganadera desde tu celular, con o sin internet.",
};

export default function Home() {
  return <LandingPage />;
}
