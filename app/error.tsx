"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { logEvent } from "@/lib/logger";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logEvent("error", {
      event: "ui.route_error",
      digest: error.digest,
      errorName: error.name,
    });
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-stone-100 px-6 text-center text-stone-900">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-stone-900">Terjadi Gangguan</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Halaman gagal dimuat dengan benar. Coba muat ulang sebentar lagi.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[11px] text-stone-400">
            Ref: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700"
        >
          <RotateCw className="h-4 w-4" />
          Coba Lagi
        </button>
      </div>
    </main>
  );
}