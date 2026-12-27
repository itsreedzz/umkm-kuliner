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
  Star,
  ExternalLink,
  MapPin,
  Navigation,
  Download,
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
  qris_image_url: string | null;
  qris_note: string | null;
  rating: number | null;
  review_message: string | null;
  items: TrackedOrderItem[];
  customer_lat: number | null;
  customer_lng: number | null;
  driver_lat: number | null;
  driver_lng: number | null;
  driver_updated_at: string | null;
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

  // State Rating & Pesan
  const [pickedRating, setPickedRating] = useState(5);
  const [reviewMsg, setReviewMsg] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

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

    void loadInitial();

    const timer = setInterval(() => {
      void fetchOrder(true);
    }, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [invoice, fetchOrder]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setSubmittingReview(true);

    const { error } = await supabase.rpc("submit_order_review", {
      p_invoice: invoice,
      p_rating: pickedRating,
      p_message: reviewMsg.trim(),
    });

    if (error) {
      setReviewError(error.message);
      setSubmittingReview(false);
      return;
    }

    setOrder((prev) =>
      prev
        ? {
            ...prev,
            rating: pickedRating,
            review_message: reviewMsg.trim() || null,
          }
        : prev
    );
    setSubmittingReview(false);
  };

  const [downloadingQris, setDownloadingQris] = useState(false);

  const handleDownloadQris = async (url: string, storeName: string) => {
    setDownloadingQris(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Gagal mengunduh gambar");
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes("jpeg")
        ? "jpg"
        : blob.type.includes("webp")
          ? "webp"
          : "png";
      const safeName = storeName.replace(/[^a-zA-Z0-9]+/g, "_");
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `QRIS_${safeName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingQris(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />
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
            className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white"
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
              href={`/${slug}/order`}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
              aria-label="Kembali ke daftar pesanan"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-stone-900">
                Status Pesanan
              </h1>
              <p className="text-xs font-medium text-red-600">
                {order.invoice_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchOrder(false)}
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
                            ? "bg-red-600 text-white shadow-sm"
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

          {/* Peta Pelacakan GPS Kurir Live (Khusus Delivery) */}
          {order.order_type === "delivery" &&
            order.driver_lat != null &&
            order.driver_lng != null &&
            !isCancelled && (
              <section className="overflow-hidden rounded-2xl border border-sky-200 bg-white">
                <div className="flex items-center justify-between bg-sky-50 px-4 py-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                    <Navigation className="h-4 w-4 text-sky-600" />
                    Lokasi Kurir Live
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${order.driver_lat},${order.driver_lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 underline"
                  >
                    <MapPin className="h-3 w-3" />
                    Google Maps
                  </a>
                </div>
                <iframe
                  title="Peta Lokasi Kurir"
                  className="h-56 w-full border-0"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                    order.driver_lng - 0.008
                  }%2C${order.driver_lat - 0.006}%2C${
                    order.driver_lng + 0.008
                  }%2C${order.driver_lat + 0.006}&layer=mapnik&marker=${
                    order.driver_lat
                  }%2C${order.driver_lng}`}
                />
                {order.driver_updated_at && (
                  <p className="px-4 py-2 text-[11px] text-stone-500">
                    Diperbarui otomatis pukul{" "}
                    {new Date(order.driver_updated_at).toLocaleTimeString(
                      "id-ID",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      }
                    )}
                  </p>
                )}
              </section>
            )}

          {/* Kotak QRIS Custom */}
          {order.payment_method === "qris" &&
            order.payment_status === "unpaid" &&
            !isCancelled && (
              <section className="rounded-2xl border border-red-200 bg-red-50/60 p-4 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-red-600 text-white">
                  <QrCode className="h-5 w-5" />
                </div>
                <h2 className="mt-2 text-sm font-bold text-stone-900">
                  Pembayaran QRIS / E-Wallet
                </h2>
                <p className="mt-0.5 text-xs text-stone-600">
                  Total bayar:{" "}
                  <strong className="text-red-700">
                    {formatRupiah(order.total_amount)}
                  </strong>
                </p>

                {order.qris_image_url ? (
                  <div className="mt-3 rounded-xl bg-white p-3 shadow-2xs">
                    <img
                      src={order.qris_image_url}
                      alt="QRIS Toko"
                      className="mx-auto max-h-64 w-auto rounded-lg object-contain"
                    />
                    {order.qris_note && (
                      <p className="mt-2 text-xs font-semibold text-stone-700">
                        {order.qris_note}
                      </p>
                    )}
                    <button
                    type="button"
                    disabled={downloadingQris}
                    onClick={() =>
                      void handleDownloadQris(
                        order.qris_image_url!,
                        order.store_name
                      )
                    }
                    className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-700 active:scale-95 disabled:opacity-60"
                  >
                    {downloadingQris ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    {downloadingQris ? "Mengunduh..." : "Unduh QRIS"}
                  </button>
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl bg-white p-2.5 text-[11px] text-stone-500">
                    Toko belum mengunggah gambar QRIS. Silakan konfirmasi lewat
                    WhatsApp kasir di bawah.
                  </p>
                )}
              </section>
            )}

          {/* Form Rating & Pesan (Muncul saat Pesanan Selesai) */}
          {order.order_status === "completed" && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
              {order.rating ? (
                <div className="text-center">
                  <p className="text-xs font-bold text-stone-900">
                    Terima kasih atas penilaianmu!
                  </p>
                  <div className="mt-2 flex justify-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-6 w-6 ${
                          star <= (order.rating ?? 0)
                            ? "fill-amber-400 text-amber-400"
                            : "text-stone-300"
                        }`}
                      />
                    ))}
                  </div>
                  {order.review_message && (
                    <p className="mt-2 rounded-xl bg-white p-2.5 text-xs italic text-stone-600">
                      “{order.review_message}”
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div className="text-center">
                    <h2 className="text-sm font-bold text-stone-900">
                      Bagaimana pesananmu?
                    </h2>
                    <p className="text-[11px] text-stone-500">
                      Beri rating dan pesan untuk {order.store_name}
                    </p>
                    <div className="mt-2.5 flex justify-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setPickedRating(star)}
                          className="transition active:scale-90"
                          aria-label={`Beri bintang ${star}`}
                        >
                          <Star
                            className={`h-7 w-7 ${
                              star <= pickedRating
                                ? "fill-amber-400 text-amber-400"
                                : "text-stone-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {reviewError && (
                    <p className="text-center text-xs font-medium text-red-600">
                      {reviewError}
                    </p>
                  )}

                  <textarea
                    rows={2}
                    value={reviewMsg}
                    onChange={(e) => setReviewMsg(e.target.value)}
                    placeholder="Tulis pesan atau masukan untuk toko (opsional)..."
                    className="w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs text-stone-900 outline-none focus:border-red-500"
                  />

                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-600 disabled:bg-stone-300"
                  >
                    {submittingReview ? "Mengirim..." : "Kirim Rating & Pesan"}
                  </button>
                </form>
              )}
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
                <span className="text-red-600">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            </div>
          </section>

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
          <Loader2 className="h-6 w-6 animate-spin text-red-500" />
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
