"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  ChefHat,
  BellRing,
  CheckCircle2,
  XCircle,
  MessageCircle,
  RefreshCw,
  QrCode,
  Loader2,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
  type OrderStatus,
  type SelectedVariant,
} from "@/lib/supabase";

interface TrackedOrderItem {
  product_name: string;
  unit_price: number;
  quantity: number;
  selected_variants: SelectedVariant[];
  notes: string | null;
}

interface TrackedOrder {
  invoice_number: string;
  customer_name: string;
  order_type: OrderType;
  table_or_address: string | null;
  subtotal: number;
  extra_fee: number;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  created_at: string;
  store_name: string;
  store_whatsapp: string;
  items: TrackedOrderItem[];
}

function normalizeWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

const STEPS: { key: OrderStatus; label: string; icon: typeof Clock }[] = [
  { key: "pending", label: "Menunggu", icon: Clock },
  { key: "cooking", label: "Dimasak", icon: ChefHat },
  { key: "ready", label: "Siap", icon: BellRing },
  { key: "completed", label: "Selesai", icon: CheckCircle2 },
];

function OrderTrackingContent() {
  const params = useParams<{ slug: string; invoice: string }>();
  const { slug, invoice } = params;

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      const { data, error } = await supabase.rpc("get_order_by_invoice", {
        p_invoice: invoice,
      });
      if (!error && data) {
        setOrder(data as TrackedOrder);
      }
      setLoading(false);
      setRefreshing(false);
    },
    [invoice]
  );

    useEffect(() => {
    let active = true;

    async function loadInitial() {
      const { data, error } = await supabase.rpc("get_order_by_invoice", {
        p_invoice: invoice,
      });
      if (!active) return;
      if (!error && data) {
        setOrder(data as TrackedOrder);
      }
      setLoading(false);
    }

    loadInitial();

    // Cek otomatis status pesanan setiap 10 detik (aman untuk guest)
    const timer = setInterval(() => {
      void fetchOrder(true);
    }, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [invoice, fetchOrder]);


  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-stone-100">
        <div className="mx-auto flex min-h-screen max-w-[430px] flex-col items-center justify-center bg-stone-50 p-6 text-center shadow-sm">
          <XCircle className="h-10 w-10 text-red-400" />
          <h1 className="mt-3 text-base font-bold text-stone-900">
            Pesanan tidak ditemukan
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Periksa kembali nomor invoice: {invoice}
          </p>
          <Link
            href={`/${slug}`}
            className="mt-5 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white"
          >
            Kembali ke Menu
          </Link>
        </div>
      </div>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.key === order.order_status);
  const isCancelled = order.order_status === "cancelled";

  const typeLabel =
    order.order_type === "dine_in"
      ? "Makan di Tempat"
      : order.order_type === "takeaway"
        ? "Bungkus / Takeaway"
        : "Delivery";

  const waMessage = [
    `Halo *${order.store_name}*, saya ingin konfirmasi pesanan:`,
    `No. Pesanan: *${order.invoice_number}*`,
    `Nama: ${order.customer_name}`,
    `Tipe: ${typeLabel}${
      order.table_or_address ? ` (${order.table_or_address})` : ""
    }`,
    `Total: *${formatRupiah(order.total_amount)}*`,
  ].join("\n");

  const waUrl = `https://wa.me/${normalizeWaNumber(
    order.store_whatsapp
  )}?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-10 shadow-sm">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-stone-200/70 bg-white px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href={`/${slug}`}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
              aria-label="Kembali ke menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-stone-900">
                Status Pesanan
              </h1>
              <p className="text-xs font-medium text-orange-600">
                {order.invoice_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchOrder(false)}
            disabled={refreshing}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            aria-label="Perbarui status"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </header>

        <div className="space-y-4 p-4">
          {/* Status Stepper */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-900">
                Progres Pesanan
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  order.payment_status === "paid"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {order.payment_status === "paid" ? "Lunas" : "Belum Lunas"}
              </span>
            </div>

            {isCancelled ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
                <XCircle className="h-5 w-5" />
                Pesanan Dibatalkan
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-4 gap-1">
                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const active = idx <= currentStepIndex;
                  return (
                    <div
                      key={step.key}
                      className="flex flex-col items-center text-center"
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                          active
                            ? "bg-orange-500 text-white shadow-sm"
                            : "bg-stone-100 text-stone-400"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span
                        className={`mt-1.5 text-[11px] font-semibold ${
                          active ? "text-stone-900" : "text-stone-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kotak QRIS (jika pilih QRIS & belum bayar) */}
          {order.payment_method === "qris" &&
            order.payment_status === "unpaid" &&
            !isCancelled && (
              <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white">
                  <QrCode className="h-6 w-6" />
                </div>
                <h2 className="mt-2.5 text-sm font-bold text-stone-900">
                  Pembayaran QRIS / E-Wallet
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  Total yang harus dibayar:{" "}
                  <strong className="text-orange-700">
                    {formatRupiah(order.total_amount)}
                  </strong>
                </p>
                <p className="mt-2 rounded-xl bg-white p-2.5 text-[11px] text-stone-500">
                  Integrasi QRIS otomatis (Midtrans/Xendit) akan tampil di sini.
                  Untuk sementara, konfirmasi pembayaran lewat WhatsApp kasir di
                  bawah.
                </p>
              </section>
            )}

          {/* Struk Digital */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">Struk Digital</h2>
            <div className="mt-2 space-y-1 text-xs text-stone-500">
              <p>
                Pemesan:{" "}
                <span className="font-semibold text-stone-800">
                  {order.customer_name}
                </span>
              </p>
              <p>
                Tipe:{" "}
                <span className="font-semibold text-stone-800">
                  {typeLabel}
                  {order.table_or_address ? ` • ${order.table_or_address}` : ""}
                </span>
              </p>
            </div>

            <div className="my-3 divide-y divide-stone-100 border-y border-stone-100 py-2">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.product_name}-${idx}`}
                  className="flex items-start justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-900">
                      {item.quantity}x {item.product_name}
                    </p>
                    {item.selected_variants?.length > 0 && (
                      <p className="text-[11px] text-stone-500">
                        {item.selected_variants.map((v) => v.name).join(", ")}
                      </p>
                    )}
                    {item.notes && (
                      <p className="text-[11px] italic text-stone-400">
                        “{item.notes}”
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-xs font-bold text-stone-900">
                    {formatRupiah(item.unit_price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-500">
                <span>Subtotal</span>
                <span>{formatRupiah(order.subtotal)}</span>
              </div>
              {order.extra_fee > 0 && (
                <div className="flex justify-between text-stone-500">
                  <span>Biaya Kemasan</span>
                  <span>{formatRupiah(order.extra_fee)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 text-sm font-bold text-stone-900">
                <span>Total</span>
                <span className="text-orange-600">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            </div>
          </section>

          {/* Tombol WhatsApp & Pesan Lagi */}
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Konfirmasi ke WhatsApp Kasir
          </a>

          <Link
            href={`/${slug}`}
            className="block w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-center text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            Pesan Menu Lainnya
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
