import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/warung-makan-redz",
    name: "Warung Makan Redz — Pesan Online",
    short_name: "Redz",
    description:
      "Aplikasi pesan makanan dan minuman cepat untuk Warung Makan Redz.",
    start_url: "/warung-makan-redz",
    scope: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#dc2626",
    orientation: "portrait",
    lang: "id",
    categories: ["food", "shopping"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Lihat Menu",
        short_name: "Menu",
        url: "/warung-makan-redz",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Pesanan Saya",
        short_name: "Pesanan",
        url: "/warung-makan-redz/order",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}