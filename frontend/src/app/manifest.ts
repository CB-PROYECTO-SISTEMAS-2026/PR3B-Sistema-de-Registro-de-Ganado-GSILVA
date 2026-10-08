import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Registro de Ganado",
    short_name: "Arreo",
    description: "Registro y control del hato, también sin conexión.",
    start_url: "/animals",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#059669",
    lang: "es",
    icons: [
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
