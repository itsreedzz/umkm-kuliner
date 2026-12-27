import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Warung Makan Redz — Pesan Online",
    short_name: "Redz",
    description:
      "Aplikasi pesan makanan dan minuman cepat untuk Warung Makan Redz.",
    start_url: "/warung-makan-redz",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#dc2626",
    orientation: "portrait",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
