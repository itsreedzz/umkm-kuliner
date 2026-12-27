"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Download,
  History,
  Loader2,
  QrCode,
  RotateCcw,
  Save,
  ShoppingBag,
  Star,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type Store,
  type Order,
  type OrderItem,
} from "@/lib/supabase";
import {
  downloadDailyRecapExcel,
  type DailyRecapRow,
} from "@/lib/exportRecapExcel";

interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

export default function AdminReportsPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayKey, setTodayKey] = useState("");

  // State Pengaturan QRIS Custom
  const [qrisUrl, setQrisUrl] = useState("");
  const [qrisNote, setQrisNote] = useState("");
  const [savingQris, setSavingQris] = useState(false);
  const [qrisSavedMsg, setQrisSavedMsg] = useState<string | null>(null);

  // State Rekap Excel & Reset
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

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

      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      setTodayKey(`${y}-${m}-${d}`);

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

      const typedStore = storeData as Store & {
        qris_image_url?: string | null;
        qris_note?: string | null;
      };
      setStore(typedStore);
      setQrisUrl(typedStore.qris_image_url ?? "");
      setQrisNote(typedStore.qris_note ?? "");

      const { data: orderData } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("store_id", storeData.id)
        .order("created_at", { ascending: false });

      if (!active) return;
      setOrders((orderData as OrderWithItems[]) ?? []);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  const stats = useMemo(() => {
    // Hanya hitung pesanan yang SUDAH LUNAS dan SUDAH SELESAI
    const confirmedOrders = orders.filter(
      (o) => o.payment_status === "paid" && o.order_status === "completed"
    );
    const todayConfirmed = todayKey
      ? confirmedOrders.filter((o) => o.created_at.slice(0, 10) === todayKey)
      : confirmedOrders;

    const omzetToday = todayConfirmed.reduce(
      (sum, o) => sum + (o.total_amount ?? 0),
      0
    );
    const paidToday = omzetToday;

    const menuMap = new Map<string, { qty: number; revenue: number }>();
    for (const o of confirmedOrders) {
      for (const item of o.order_items ?? []) {
        const prev = menuMap.get(item.product_name) ?? { qty: 0, revenue: 0 };
        menuMap.set(item.product_name, {
          qty: prev.qty + item.quantity,
          revenue: prev.revenue + item.unit_price * item.quantity,
        });
      }
    }

    const topMenu = Array.from(menuMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    const reviews = orders.filter(
      (o) => typeof o.rating === "number" && o.rating > 0
    );
    const avgRating =
      reviews.length > 0
        ? reviews.reduce((s, r) => s + (r.rating ?? 0), 0) / reviews.length
        : 0;

    return {
      totalOrders: orders.length,
      todayCount: todayConfirmed.length,
      omzetToday,
      paidToday,
      topMenu,
      reviews,
      avgRating,
    };
  }, [orders, todayKey]);

  const handleSaveQris = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    setSavingQris(true);
    setQrisSavedMsg(null);

    const { error } = await supabase
      .from("stores")
      .update({
        qris_image_url: qrisUrl.trim() || null,
        qris_note: qrisNote.trim() || null,
      })
      .eq("id", store.id);

    setSavingQris(false);
    setQrisSavedMsg(
      error
        ? `Gagal menyimpan: ${error.message}`
        : "Pengaturan QRIS berhasil disimpan!"
    );
  };

  const handleArchiveAndReset = async () => {
    if (!store || resetting) return;
    setResetting(true);
    setResetError(null);
    setResetMsg(null);

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
      now.getDate()
    )}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    const safeStoreName = store.name
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const fileName = `Rekap_${safeStoreName}_${stamp}.xlsx`;

    const { data, error } = await supabase.rpc(
      "archive_and_reset_store_orders",
      {
        p_store_id: store.id,
        p_file_name: fileName,
      }
    );

    if (error || !data) {
      setResetError(error?.message ?? "Gagal membuat rekap dan mereset data.");
      setResetting(false);
      return;
    }

    const savedRecap = data as DailyRecapRow;
    try {
      downloadDailyRecapExcel(savedRecap);
    } catch {
      // Tetap lanjut karena arsip sudah tersimpan aman di History Daily
    }

    setOrders([]);
    setConfirmOpen(false);
    setResetting(false);
    setResetMsg(
      `Berhasil! File ${savedRecap.file_name} terunduh & tersimpan di History Daily.`
    );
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
          <h1 className="text-lg font-bold text-stone-900">
            Rekap, Ulasan & Pengaturan
          </h1>
          <p className="text-xs text-stone-500">{store?.name ?? "Admin"}</p>
        </header>

        <main className="space-y-4 p-4">
          {/* Kartu Omzet Hari Ini */}
          <section className="rounded-2xl bg-gradient-to-br from-red-600 to-red-700 p-5 text-white shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-medium text-red-100">
              <TrendingUp className="h-4 w-4" />
              <span>Omzet Hari Ini</span>
            </div>
            <p className="mt-1 text-3xl font-bold tracking-tight">
              {formatRupiah(stats.omzetToday)}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-red-500/50 pt-3">
              <div>
                <p className="text-[11px] text-red-100">Sudah Lunas</p>
                <p className="text-sm font-bold">
                  {formatRupiah(stats.paidToday)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-red-100">Order Hari Ini</p>
                <p className="flex items-center gap-1 text-sm font-bold">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {stats.todayCount} pesanan
                </p>
              </div>
            </div>
          </section>

          {/* Kartu Aksi Rekap Excel & Reset */}
          <section className="rounded-2xl border border-red-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-stone-900">
                Rekap Harian & Reset Data
              </h2>
              <Link
                href="/admin/history"
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
              >
                <History className="h-3.5 w-3.5" />
                History Daily
              </Link>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Unduh otomatis seluruh omzet, pesanan ({stats.totalOrders}), dan
              ulasan ke Excel, simpan ke <strong>History Daily</strong>, lalu
              reset aktivitas kembali ke 0. Menu, toko, & QRIS tetap aman.
            </p>

            {resetMsg && (
              <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {resetMsg}
              </div>
            )}
            {resetError && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {resetError}
              </div>
            )}

            <button
              type="button"
              disabled={stats.totalOrders === 0 || resetting}
              onClick={() => {
                setResetError(null);
                setResetMsg(null);
                setConfirmOpen(true);
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              <Download className="h-4 w-4" />
              Rekap Excel & Reset Semua
            </button>
          </section>

          {/* Menu Paling Laris */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-bold text-stone-900">
              Menu Paling Laris
            </h2>
            {stats.topMenu.length === 0 ? (
              <p className="mt-2 text-xs text-stone-400">
                Belum ada penjualan tercatat.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-stone-100">
                {stats.topMenu.map((item, idx) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-xs font-bold text-red-600">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-stone-500">
                          {item.qty} terjual
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-stone-900">
                      {formatRupiah(item.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Ulasan Pelanggan */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-900">
                Ulasan Pelanggan
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {stats.reviews.length > 0 ? stats.avgRating.toFixed(1) : "0.0"} (
                {stats.reviews.length})
              </span>
            </div>

            {stats.reviews.length === 0 ? (
              <p className="mt-2 text-xs text-stone-400">
                Belum ada ulasan dari pelanggan.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {stats.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-stone-100 bg-stone-50 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-stone-900">
                        {rev.customer_name}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    {rev.review_message && (
                      <p className="mt-1 text-xs text-stone-700">
                        “{rev.review_message}”
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-stone-400">
                      {rev.invoice_number}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pengaturan QRIS Custom */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-red-600" />
              <h2 className="text-sm font-bold text-stone-900">
                Pengaturan QRIS Custom
              </h2>
            </div>
            <form onSubmit={handleSaveQris} className="mt-3 space-y-3">
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Link Gambar QRIS
                </label>
                <input
                  type="url"
                  value={qrisUrl}
                  onChange={(e) => setQrisUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Catatan Pembayaran
                </label>
                <input
                  type="text"
                  value={qrisNote}
                  onChange={(e) => setQrisNote(e.target.value)}
                  placeholder="Contoh: Scan lalu kirim bukti bayar ke WA"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-red-500"
                />
              </div>
              {qrisSavedMsg && (
                <p className="text-xs font-medium text-emerald-700">
                  {qrisSavedMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={savingQris}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
              >
                {savingQris ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Simpan Pengaturan QRIS
              </button>
            </form>
          </section>
        </main>

        {/* Modal Konfirmasi Reset */}
        {confirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
              <div className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-base font-bold">
                  Rekap & Reset Sekarang?
                </h3>
              </div>
              <p className="mt-2 text-xs text-stone-600">
                Semua data pesanan ({stats.totalOrders}), omzet, dan ulasan (
                {stats.reviews.length}) akan diarsipkan ke{" "}
                <strong>History Daily</strong>, file Excel otomatis terunduh,
                lalu tampilan admin direset ke <strong>0</strong>.
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setConfirmOpen(false)}
                  className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleArchiveAndReset()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {resetting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Ya, Rekap & Reset
                </button>
              </div>
            </div>
          </div>
        )}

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
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-semibold text-red-600"
          >
            <BarChart3 className="h-5 w-5" />
            <span>Rekap</span>
          </Link>
          <Link
            href="/admin/history"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium text-stone-400 hover:text-red-600"
          >
            <History className="h-5 w-5" />
            <span>History</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
