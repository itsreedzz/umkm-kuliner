"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ClipboardList,
  UtensilsCrossed,
  BarChart3,
  Loader2,
  TrendingUp,
  ShoppingBag,
  CheckCircle2,
  Save,
  QrCode,
  Star,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type Store,
  type Order,
  type OrderItem,
} from "@/lib/supabase";

interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

export default function AdminReportsPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayStr, setTodayStr] = useState("");

  // Pengaturan Toko & QRIS Custom
  const [storeName, setStoreName] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [packagingFee, setPackagingFee] = useState("0");
  const [qrisImageUrl, setQrisImageUrl] = useState("");
  const [qrisNote, setQrisNote] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;

    async function init() {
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

      const s = storeData as Store;
      setStore(s);
      setStoreName(s.name);
      setWaNumber(s.whatsapp_number);
      setPackagingFee(String(s.packaging_fee));
      setQrisImageUrl(s.qris_image_url ?? "");
      setQrisNote(s.qris_note ?? "");

      const { data: orderData } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("store_id", s.id)
        .order("created_at", { ascending: false });

      if (!active) return;
      setOrders((orderData as OrderWithItems[]) ?? []);
      setTodayStr(new Date().toDateString());
      setLoading(false);
    }

    void init();
    return () => {
      active = false;
    };
  }, [router]);

  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.order_status !== "cancelled");
    const todayOrders = todayStr
      ? validOrders.filter(
          (o) => new Date(o.created_at).toDateString() === todayStr
        )
      : [];

    const todayRevenue = todayOrders.reduce((s, o) => s + o.total_amount, 0);
    const todayPaidRevenue = todayOrders
      .filter((o) => o.payment_status === "paid")
      .reduce((s, o) => s + o.total_amount, 0);

    const itemCountMap = new Map<string, { qty: number; revenue: number }>();
    for (const o of validOrders) {
      for (const item of o.order_items ?? []) {
        const cur = itemCountMap.get(item.product_name) ?? {
          qty: 0,
          revenue: 0,
        };
        cur.qty += item.quantity;
        cur.revenue += item.unit_price * item.quantity;
        itemCountMap.set(item.product_name, cur);
      }
    }

    const topItems = Array.from(itemCountMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const reviews = orders.filter(
      (o) => typeof o.rating === "number" && o.rating >= 1
    );
    const avgRating =
      reviews.length > 0
        ? reviews.reduce((s, r) => s + (r.rating ?? 0), 0) / reviews.length
        : 0;

    return {
      todayCount: todayOrders.length,
      todayRevenue,
      todayPaidRevenue,
      topItems,
      reviews,
      avgRating,
    };
  }, [orders, todayStr]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;

    setSavingSettings(true);
    setSavedNotice(false);
    const fee = Math.max(0, Math.round(Number(packagingFee) || 0));

    const payload = {
      name: storeName.trim(),
      whatsapp_number: waNumber.trim(),
      packaging_fee: fee,
      qris_image_url: qrisImageUrl.trim() || null,
      qris_note: qrisNote.trim() || null,
    };

    const { error } = await supabase
      .from("stores")
      .update(payload)
      .eq("id", store.id);

    if (!error) {
      setStore({ ...store, ...payload });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    }
    setSavingSettings(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-24 shadow-sm">
        <header className="border-b border-stone-200/80 bg-white px-4 py-4">
          <h1 className="text-base font-bold text-stone-900">
            Rekap, Ulasan & Pengaturan
          </h1>
          <p className="text-xs text-stone-500">{store?.name}</p>
        </header>

        <main className="space-y-4 p-4">
          {/* Kartu Omzet Hari Ini */}
          <section className="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-4 text-white shadow-md shadow-orange-500/20">
            <div className="flex items-center gap-1.5 text-xs font-medium text-orange-100">
              <TrendingUp className="h-4 w-4" />
              Omzet Hari Ini
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight">
              {formatRupiah(stats.todayRevenue)}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/20 pt-3 text-xs">
              <div>
                <p className="text-orange-100">Sudah Lunas</p>
                <p className="font-bold">
                  {formatRupiah(stats.todayPaidRevenue)}
                </p>
              </div>
              <div>
                <p className="text-orange-100">Order Hari Ini</p>
                <p className="inline-flex items-center gap-1 font-bold">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {stats.todayCount} pesanan
                </p>
              </div>
            </div>
          </section>

          {/* Menu Terlaris */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">
              Menu Paling Laris
            </h2>
            {stats.topItems.length === 0 ? (
              <p className="mt-2 text-xs text-stone-400">
                Belum ada data penjualan.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-stone-100">
                {stats.topItems.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-stone-900">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {item.qty} terjual
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-stone-800">
                      {formatRupiah(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Rating & Pesan Pelanggan */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-900">
                Ulasan Pelanggan
              </h2>
              {stats.reviews.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {stats.avgRating.toFixed(1)} ({stats.reviews.length})
                </span>
              )}
            </div>
            {stats.reviews.length === 0 ? (
              <p className="mt-2 text-xs text-stone-400">
                Belum ada rating dari pelanggan.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {stats.reviews.slice(0, 5).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl bg-stone-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-900">
                        {rev.customer_name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    {rev.review_message && (
                      <p className="mt-1 text-stone-600">
                        “{rev.review_message}”
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-stone-400">
                      {rev.invoice_number}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Form Pengaturan Toko & QRIS Custom */}
          <form
            onSubmit={handleSaveSettings}
            className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-4"
          >
            <h2 className="text-sm font-bold text-stone-900">
              Pengaturan Toko & QRIS Custom
            </h2>

            {savedNotice && (
              <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Pengaturan & QRIS berhasil disimpan!
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Nama Toko
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-orange-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Nomor WhatsApp Kasir (format 628...)
              </label>
              <input
                type="tel"
                required
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-orange-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Biaya Kemasan Takeaway / Antar (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={packagingFee}
                onChange={(e) => setPackagingFee(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-orange-500 focus:bg-white"
              />
            </div>

            {/* QRIS Custom */}
            <div className="space-y-2.5 border-t border-stone-100 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <QrCode className="h-4 w-4 text-orange-500" />
                QRIS Custom (Bank / E-Wallet)
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-stone-500">
                  Link Gambar QRIS (PNG/JPG publik)
                </label>
                <input
                  type="url"
                  value={qrisImageUrl}
                  onChange={(e) => setQrisImageUrl(e.target.value)}
                  placeholder="https://.../qris-warung.png"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs outline-none focus:border-orange-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-stone-500">
                  Keterangan Merchant / Bank / E-Wallet
                </label>
                <input
                  type="text"
                  value={qrisNote}
                  onChange={(e) => setQrisNote(e.target.value)}
                  placeholder="a.n. Warung Makan Berkah — BCA / GoPay / Dana"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs outline-none focus:border-orange-500 focus:bg-white"
                />
              </div>
              {qrisImageUrl && (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
                  <p className="mb-2 text-[10px] font-semibold text-stone-500">
                    Pratinjau QRIS
                  </p>
                  <img
                    src={qrisImageUrl}
                    alt="Pratinjau QRIS Toko"
                    className="mx-auto max-h-48 rounded-lg bg-white object-contain p-1"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-3 text-xs font-bold text-white hover:bg-stone-800 disabled:bg-stone-400"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </form>
        </main>

        {/* Navigasi Bawah Admin */}
        <nav className="fixed right-0 bottom-0 left-0 z-30 mx-auto grid max-w-[430px] grid-cols-3 border-t border-stone-200 bg-white py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Link
            href="/admin/orders"
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-stone-400 hover:text-stone-700"
          >
            <ClipboardList className="h-5 w-5" />
            Pesanan
          </Link>
          <Link
            href="/admin/menu"
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-stone-400 hover:text-stone-700"
          >
            <UtensilsCrossed className="h-5 w-5" />
            Menu
          </Link>
          <Link
            href="/admin/reports"
            className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-orange-600"
          >
            <BarChart3 className="h-5 w-5" />
            Rekap
          </Link>
        </nav>
      </div>
    </div>
  );
}
