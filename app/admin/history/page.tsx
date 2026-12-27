"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Download,
  History,
  Loader2,
  Star,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { supabase, formatRupiah, type Store } from "@/lib/supabase";
import {
  downloadDailyRecapExcel,
  type DailyRecapRow,
} from "@/lib/exportRecapExcel";

export default function AdminHistoryPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [recaps, setRecaps] = useState<DailyRecapRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;
      if (!user) {
        router.replace("/admin/login");
        return;
      }

      const { data: storeData } = await supabase
        .from("stores")
        .select("*")
        .eq("owner_id", user.id)
        .single();

      if (!active) return;
      if (!storeData) {
        setLoading(false);
        return;
      }

      setStore(storeData as Store);

      const { data: recapData } = await supabase
        .from("daily_recaps")
        .select("*")
        .eq("store_id", storeData.id)
        .order("created_at", { ascending: false });

      if (!active) return;
      setRecaps((recapData as DailyRecapRow[]) ?? []);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  const handleDelete = async (id: string, fileName: string) => {
    const ok = window.confirm(
      `Hapus arsip "${fileName}" dari History Daily? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    setDeletingId(id);
    const { error } = await supabase
      .from("daily_recaps")
      .delete()
      .eq("id", id);

    if (!error) {
      setRecaps((prev) => prev.filter((item) => item.id !== id));
    }
    setDeletingId(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-red-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-24 shadow-sm">
        {/* Header */}
        <header className="sticky top-0 z-10 border-b border-stone-200 bg-white px-4 py-3">
          <h1 className="text-lg font-bold text-stone-900">History Daily</h1>
          <p className="text-xs text-stone-500">
            {store?.name ?? "Admin"} • Arsip rekap Excel harian
          </p>
        </header>

        <main className="space-y-3 p-4">
          {recaps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
              <History className="mx-auto h-10 w-10 text-stone-300" />
              <p className="mt-3 text-sm font-semibold text-stone-700">
                Belum ada arsip rekap harian
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Buka tab <strong>Rekap</strong> lalu tekan tombol{" "}
                <strong>Rekap Excel & Reset</strong> untuk membuat arsip
                pertama.
              </p>
              <Link
                href="/admin/reports"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <BarChart3 className="h-4 w-4" />
                Ke Halaman Rekap
              </Link>
            </div>
          ) : (
            recaps.map((recap) => (
              <div
                key={recap.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-red-600">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {recap.recap_date}
                    </div>
                    <p className="mt-0.5 break-all text-[11px] text-stone-500">
                      {recap.file_name}
                    </p>
                  </div>
                  {recap.avg_rating !== null && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {Number(recap.avg_rating).toFixed(1)} ({recap.total_reviews})
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-2.5 text-center">
                  <div>
                    <p className="text-[10px] text-stone-500">Omzet</p>
                    <p className="text-xs font-bold text-stone-900">
                      {formatRupiah(recap.total_revenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-stone-500">Lunas</p>
                    <p className="text-xs font-bold text-emerald-700">
                      {formatRupiah(recap.paid_revenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-stone-500">Pesanan</p>
                    <p className="text-xs font-bold text-stone-900">
                      {recap.total_orders} ({recap.completed_orders}✓)
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadDailyRecapExcel(recap)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Unduh Ulang Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(recap.id, recap.file_name)}
                    disabled={deletingId === recap.id}
                    className="flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-500 hover:border-red-200 hover:text-red-600 disabled:opacity-50"
                    title="Hapus Arsip"
                  >
                    {deletingId === recap.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-[430px] -translate-x-1/2 border-t border-stone-200 bg-white">
          <Link
            href="/admin/orders"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium text-stone-400 hover:text-red-600"
          >
            <ClipboardList className="h-5 w-5" />
            <span>Pesanan</span>
          </Link>
          <Link
            href="/admin/menu"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium text-stone-400 hover:text-red-600"
          >
            <UtensilsCrossed className="h-5 w-5" />
            <span>Menu</span>
          </Link>
          <Link
            href="/admin/reports"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium text-stone-400 hover:text-red-600"
          >
            <BarChart3 className="h-5 w-5" />
            <span>Rekap</span>
          </Link>
          <Link
            href="/admin/history"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-semibold text-red-600"
          >
            <History className="h-5 w-5" />
            <span>History</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
