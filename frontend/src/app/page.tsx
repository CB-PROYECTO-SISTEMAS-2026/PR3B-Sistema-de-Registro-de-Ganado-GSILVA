import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Arreo | El control total de tu ganadería",
  description:
    "Gestioná animales, corrales, vacunación y finanzas con Arreo. Funciona en el campo, con o sin internet.",
};

export default function Home() {
  return <LandingPage />;
}
