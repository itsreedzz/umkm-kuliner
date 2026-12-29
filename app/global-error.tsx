"use client";

import { useEffect } from "react";
import { logEvent } from "@/lib/logger";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logEvent("error", {
      event: "ui.global_error",
      digest: error.digest,
      errorName: error.name,
    });
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-stone-100 px-6 text-center font-sans text-stone-900">
        <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-stone-900">Aplikasi Bermasalah</h1>
          <p className="mt-2 text-sm text-stone-600">
            Terjadi kesalahan tak terduga. Muat ulang untuk kembali memesan.
          </p>
          {error.digest && (
            <p className="mt-3 font-mono text-xs text-stone-400">
              Ref: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 w-full rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700"
          >
            Muat Ulang
          </button>
        </div>
      </body>
    </html>
  );
}