"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  LogOut,
  RefreshCw,
  Store as StoreIcon,
  UtensilsCrossed,
  Loader2,
  XCircle,
  ClipboardList,
  BarChart3,
  ExternalLink,
  Navigation,
  MapPin,
  History,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type Store,
  type Order,
  type OrderItem,
  type OrderStatus,
} from "@/lib/supabase";

interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

function playNotificationBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Abaikan jika browser memblokir autoplay audio sebelum interaksi user
  }
}

const STATUS_TABS: { key: "active" | OrderStatus; label: string }[] = [
  { key: "active", label: "Aktif" },
  { key: "pending", label: "Baru" },
  { key: "cooking", label: "Dimasak" },
  { key: "ready", label: "Siap" },
  { key: "completed", label: "Selesai" },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"active" | OrderStatus>("active");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingStore, setTogglingStore] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [watchId, setWatchId] = useState<number | null>(null);

  // 1. Cek login + ambil profil toko + daftar pesanan awal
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

      setStore(storeData as Store);

      const { data: orderData } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("store_id", storeData.id)
        .order("created_at", { ascending: false });

      if (!active) return;
      setOrders((orderData as OrderWithItems[]) ?? []);
      setLoading(false);
    }

    void init();
    return () => {
      active = false;
    };
  }, [router]);

  // 2. Langganan Realtime untuk pesanan baru / update status
  useEffect(() => {
    if (!store) return;
    const storeId = store.id;

    async function reloadOrders() {
      const { data } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (data) {
        setOrders(data as OrderWithItems[]);
      }
    }

    const channel = supabase
      .channel(`admin-orders-${storeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${storeId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            playNotificationBeep();
          }
          void reloadOrders();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [store]);

  const handleManualRefresh = async () => {
    if (!store) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });
    if (data) {
      setOrders(data as OrderWithItems[]);
    }
  };

  const handleToggleStore = async () => {
    if (!store || togglingStore) return;
    setTogglingStore(true);
    const nextStatus = !store.is_open;
    const { error } = await supabase
      .from("stores")
      .update({ is_open: nextStatus })
      .eq("id", store.id);
    if (!error) {
      setStore({ ...store, is_open: nextStatus });
    }
    setTogglingStore(false);
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    setBusyId(orderId);
    const { error } = await supabase
      .from("orders")
      .update({ order_status: nextStatus })
      .eq("id", orderId);
    if (!error) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, order_status: nextStatus } : o
        )
      );
    }
    setBusyId(null);
  };

  const handleMarkPaid = async (orderId: string) => {
    setBusyId(orderId);
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", orderId);
    if (!error) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, payment_status: "paid" } : o
        )
      );
    }
    setBusyId(null);
  };

  const handleStartGps = (orderId: string) => {
    if (!navigator.geolocation) {
      alert("Browser tidak mendukung GPS.");
      return;
    }
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
    setTrackingOrderId(orderId);
    const id = navigator.geolocation.watchPosition(
      async (pos) => {
        await supabase
          .from("orders")
          .update({
            driver_lat: pos.coords.latitude,
            driver_lng: pos.coords.longitude,
            driver_updated_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      },
      (err) => {
        console.error("GPS error:", err.message);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    setWatchId(id);
  };

  const handleStopGps = () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
    setWatchId(null);
    setTrackingOrderId(null);
  };

  const handleLogout = async () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  const filteredOrders = useMemo(() => {
    if (activeTab === "active") {
      return orders.filter((o) =>
        ["pending", "cooking", "ready"].includes(o.order_status)
      );
    }
    return orders.filter((o) => o.order_status === activeTab);
  }, [orders, activeTab]);

  const counts = useMemo(
    () => ({
      active: orders.filter((o) =>
        ["pending", "cooking", "ready"].includes(o.order_status)
      ).length,
      pending: orders.filter((o) => o.order_status === "pending").length,
      cooking: orders.filter((o) => o.order_status === "cooking").length,
      ready: orders.filter((o) => o.order_status === "ready").length,
      completed: orders.filter((o) => o.order_status === "completed").length,
    }),
    [orders]
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-stone-100">
        <div className="mx-auto flex min-h-screen max-w-[430px] flex-col items-center justify-center bg-stone-50 p-6 text-center shadow-sm">
          <StoreIcon className="h-10 w-10 text-stone-300" />
          <h1 className="mt-3 text-base font-bold text-stone-900">
            Akun belum terhubung ke toko
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Pastikan kolom <code>owner_id</code> di tabel <code>stores</code>{" "}
            sudah sesuai dengan akun yang login.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white"
          >
            Keluar & Ganti Akun
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-24 shadow-sm">
        {/* Header Kasir */}
        <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white px-4 pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-base font-bold text-stone-900">
                  {store.name}
                </h1>
                <Link
                  href={`/${store.slug}`}
                  target="_blank"
                  className="text-stone-400 hover:text-red-500"
                  aria-label="Lihat katalog toko"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="text-xs text-stone-500">Papan Pesanan Real-Time</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleManualRefresh}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                aria-label="Muat ulang"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-red-50 hover:text-red-600"
                aria-label="Keluar"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Toggle Buka / Tutup Toko */}
          <button
            type="button"
            disabled={togglingStore}
            onClick={handleToggleStore}
            className={`mt-3 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
              store.is_open
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-red-50 text-red-800 ring-1 ring-red-200"
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  store.is_open ? "bg-emerald-500" : "bg-red-600"
                }`}
              />
              Status Toko: {store.is_open ? "BUKA" : "TUTUP"}
            </span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold shadow-xs">
              {togglingStore
                ? "Menyimpan..."
                : store.is_open
                  ? "Tutup Sementara"
                  : "Buka Toko"}
            </span>
          </button>

          {/* Tabs Filter Status */}
          <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
            {STATUS_TABS.map((tab) => {
              const active = activeTab === tab.key;
              const badgeCount = counts[tab.key as keyof typeof counts] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-red-600 text-white"
                      : "border border-stone-200 bg-white text-stone-600"
                  }`}
                >
                  {tab.label}
                  {badgeCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Daftar Pesanan */}
        <main className="space-y-3 p-4">
          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-12 text-center">
              <ClipboardList className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm font-semibold text-stone-600">
                Belum ada pesanan di tab ini
              </p>
              <p className="text-xs text-stone-400">
                Pesanan baru akan muncul otomatis secara real-time.
              </p>
            </div>
          ) : (
            filteredOrders.map((order) => (
              <IncomingOrderCard
                key={order.id}
                order={order}
                busy={busyId === order.id}
                isTrackingGps={trackingOrderId === order.id}
                onChangeStatus={(status) =>
                  handleUpdateOrderStatus(order.id, status)
                }
                onMarkPaid={() => handleMarkPaid(order.id)}
                onStartGps={() => handleStartGps(order.id)}
                onStopGps={handleStopGps}
              />
            ))
          )}
        </main>

        {/* Navigasi Bawah Admin */}
        <nav className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-[430px] -translate-x-1/2 border-t border-stone-200 bg-white">
          <Link
            href="/admin/orders"
            className="flex flex-1 flex-col items-center py-2.5 text-[11px] font-semibold text-red-600"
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

/* -------------------------------------------------------------------------- */
/*                            IncomingOrderCard                               */
/* -------------------------------------------------------------------------- */
function IncomingOrderCard({
  order,
  busy,
  isTrackingGps,
  onChangeStatus,
  onMarkPaid,
  onStartGps,
  onStopGps,
}: {
  order: OrderWithItems;
  busy: boolean;
  isTrackingGps: boolean;
  onChangeStatus: (next: OrderStatus) => void;
  onMarkPaid: () => void;
  onStartGps: () => void;
  onStopGps: () => void;
}) {
  const timeText = new Date(order.created_at).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const typeLabel =
    order.order_type === "dine_in"
      ? "Makan Sini"
      : order.order_type === "takeaway"
        ? "Bungkus"
        : "Antar";

  const statusMeta: Record<
    OrderStatus,
    { label: string; cls: string; icon: typeof Clock }
  > = {
    pending: {
      label: "Baru",
      cls: "bg-red-100 text-red-700",
      icon: Clock,
    },
    cooking: {
      label: "Dimasak",
      cls: "bg-blue-100 text-blue-700",
      icon: ChefHat,
    },
    ready: {
      label: "Siap",
      cls: "bg-purple-100 text-purple-700",
      icon: BellRing,
    },
    completed: {
      label: "Selesai",
      cls: "bg-emerald-100 text-emerald-700",
      icon: CheckCircle2,
    },
    cancelled: {
      label: "Batal",
      cls: "bg-red-100 text-red-700",
      icon: XCircle,
    },
  };

  const meta = statusMeta[order.order_status];
  const StatusIcon = meta.icon;

  return (
    <article className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs">
      {/* Baris Atas */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-red-600">
            {order.invoice_number}
          </p>
          <p className="mt-0.5 text-sm font-bold text-stone-900">
            {order.customer_name}{" "}
            <span className="text-xs font-normal text-stone-400">
              • {timeText}
            </span>
          </p>
          <p className="text-xs text-stone-500">
            {typeLabel}
            {order.table_or_address ? ` • ${order.table_or_address}` : ""} •{" "}
            {order.customer_phone}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.cls}`}
        >
          <StatusIcon className="h-3 w-3" />
          {meta.label}
        </span>
      </div>

      {/* Daftar Menu */}
      <div className="my-3 space-y-1.5 border-y border-stone-100 py-2.5">
        {order.order_items?.map((item) => (
          <div key={item.id} className="flex justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-stone-900">
                {item.quantity}x {item.product_name}
              </p>
              {item.selected_variants?.length > 0 && (
                <p className="text-[11px] text-stone-500">
                  {item.selected_variants.map((v) => v.name).join(", ")}
                </p>
              )}
              {item.notes && (
                <p className="text-[11px] italic text-amber-700">
                  Catatan: {item.notes}
                </p>
              )}
            </div>
            <span className="shrink-0 font-semibold text-stone-700">
              {formatRupiah(item.unit_price * item.quantity)}
            </span>
          </div>
        ))}
      </div>

      {/* Total & Status Bayar */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] text-stone-400">
            {order.payment_method === "qris"
              ? "QRIS / E-Wallet"
              : "Bayar Kasir / WA"}
          </p>
          <p className="text-sm font-bold text-stone-900">
            {formatRupiah(order.total_amount)}
          </p>
        </div>

        {order.payment_status === "paid" ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            Lunas
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onMarkPaid}
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            Tandai Lunas
          </button>
        )}
      </div>

      {/* Tombol GPS Khusus Pesanan Antar (Delivery) */}
      {order.order_type === "delivery" &&
        ["cooking", "ready"].includes(order.order_status) && (
          <div className="mt-3 flex gap-2">
            {order.customer_lat != null && order.customer_lng != null && (
              <a
                href={`https://www.google.com/maps?q=${order.customer_lat},${order.customer_lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                <MapPin className="h-3.5 w-3.5 text-red-500" />
                Titik Pembeli
              </a>
            )}
            <button
              type="button"
              onClick={isTrackingGps ? onStopGps : onStartGps}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-white ${
                isTrackingGps
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-sky-600 hover:bg-sky-700"
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              {isTrackingGps ? "Hentikan GPS" : "Bagikan GPS Kurir"}
            </button>
          </div>
        )}

      {/* Tombol Aksi Dapur */}
      <div className="mt-3 flex gap-2">
        {order.order_status === "pending" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => onChangeStatus("cooking")}
              className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50"
            >
              Mulai Masak
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onChangeStatus("cancelled")}
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Batal
            </button>
          </>
        )}
        {order.order_status === "cooking" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangeStatus("ready")}
            className="flex-1 rounded-xl bg-purple-600 py-2.5 text-xs font-bold text-white hover:bg-purple-700 disabled:opacity-50"
          >
            Tandai Siap Diambil / Diantar
          </button>
        )}
        {order.order_status === "ready" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangeStatus("completed")}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Selesaikan Pesanan
          </button>
        )}
      </div>
    </article>
  );
}
