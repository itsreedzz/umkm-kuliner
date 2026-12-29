"use client";

import { RotateCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-stone-100 px-6 text-center text-stone-900">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-stone-900">Koneksi Terputus</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Kamu sedang offline. Periksa koneksi internetmu lalu muat ulang untuk
          lanjut memesan di Warung Makan Redz.
        </p>
        <p className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500">
          Tenang, isi keranjang yang sudah dipilih tetap tersimpan di perangkatmu.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700"
        >
          <RotateCw className="h-4 w-4" />
          Coba Lagi
        </button>
      </div>
    </main>
  );
}