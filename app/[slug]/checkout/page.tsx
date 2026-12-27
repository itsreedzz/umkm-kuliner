"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Utensils,
  ShoppingBag,
  Bike,
  QrCode,
  MessageCircle,
  Loader2,
  AlertCircle,
  MapPin,
  LogIn,
  Lock,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type Store,
  type OrderType,
  type PaymentMethod,
} from "@/lib/supabase";
import { useCartStore } from "@/store/useCartStore";
import { saveInvoiceToHistory } from "@/lib/orderHistory";
import CustomerBottomNav from "@/components/storefront/CustomerBottomNav";

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomUUID().slice(0, 8).toUpperCase();
  return `ORD-${y}${m}${d}-${rand}`;
}

function normalizeWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

function CheckoutContent() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const items = useCartStore((state) => state.items);
  const storeSlug = useCartStore((state) => state.storeSlug);
  const clearCart = useCartStore((state) => state.clearCart);

  const [store, setStore] = useState<Store | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("dine_in");
  const [tableOrAddress, setTableOrAddress] = useState("");
  const [customerLat, setCustomerLat] = useState<number | null>(null);
  const [customerLng, setCustomerLng] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_wa");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      const [{ data: storeData }, { data: authData }] = await Promise.all([
        supabase.from("stores").select("*").eq("slug", slug).single(),
        supabase.auth.getUser(),
      ]);

      if (!active) return;

      if (storeData) {
        setStore(storeData as Store);
      }

      const currentUser = authData.user ?? null;
      setUser(currentUser);

      if (currentUser) {
        const googleName =
          (currentUser.user_metadata?.full_name as string | undefined) ||
          (currentUser.user_metadata?.name as string | undefined) ||
          "";
        if (googleName) {
          setCustomerName((prev) => prev || googleName);
        }
      }

      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/${slug}/checkout`,
      },
    });
    setAuthBusy(false);
  };

  const cartItems = mounted && storeSlug === slug ? items : [];
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const extraFee = orderType === "dine_in" ? 0 : (store?.packaging_fee ?? 0);
  const totalAmount = subtotal + extraFee;

  const handlePickLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg("Browser tidak mendukung fitur GPS.");
      return;
    }
    setLocating(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCustomerLat(lat);
        setCustomerLng(lng);

        const fallbackText = `Lokasi GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=id`
          );
          if (res.ok) {
            const data = (await res.json()) as { display_name?: string };
            setTableOrAddress(data.display_name?.trim() || fallbackText);
          } else {
            setTableOrAddress(fallbackText);
          }
        } catch {
          setTableOrAddress(fallbackText);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setErrorMsg(
          "Gagal mengambil lokasi. Pastikan izin GPS browser diaktifkan."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      setErrorMsg("Silakan login terlebih dahulu untuk checkout.");
      return;
    }
    if (!store) return;
    if (!store.is_open) {
      setErrorMsg("Maaf, toko sedang tutup sementara.");
      return;
    }
    if (cartItems.length === 0) {
      setErrorMsg("Keranjang masih kosong.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg("Nama dan nomor WhatsApp wajib diisi.");
      return;
    }
    if (orderType === "dine_in" && !tableOrAddress.trim()) {
      setErrorMsg("Mohon isi nomor meja.");
      return;
    }
    if (orderType === "delivery" && !tableOrAddress.trim()) {
      setErrorMsg("Mohon isi alamat pengantaran lengkap.");
      return;
    }

    setSubmitting(true);
    try {
      const invoiceNumber = generateInvoiceNumber();
      const orderId = crypto.randomUUID();

      // 1. Simpan header pesanan ke tabel orders
      const { error: orderError } = await supabase.from("orders").insert({
        id: orderId,
        user_id: user.id,
        store_id: store.id,
        invoice_number: invoiceNumber,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        order_type: orderType,
        table_or_address: tableOrAddress.trim() || null,
        subtotal,
        extra_fee: extraFee,
        total_amount: totalAmount,
        payment_method: paymentMethod,
        payment_status: "unpaid",
        order_status: "pending",
        customer_lat: orderType === "delivery" ? customerLat : null,
        customer_lng: orderType === "delivery" ? customerLng : null,
      });

      if (orderError) {
        throw new Error(orderError.message);
      }

      // 2. Simpan rincian menu ke tabel order_items
      const orderItemsPayload = cartItems.map((item) => ({
        order_id: orderId,
        product_id: item.productId,
        product_name: item.productName,
        unit_price: item.unitPrice,
        quantity: item.quantity,
        selected_variants: item.selectedVariants,
        notes: item.notes || null,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(orderItemsPayload);

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      // 3. Jika bayar via WA/kasir, siapkan format pesan WhatsApp
      if (paymentMethod === "cash_wa") {
        const typeLabel =
          orderType === "dine_in"
            ? "Makan di Tempat"
            : orderType === "takeaway"
              ? "Bungkus / Takeaway"
              : "Delivery";

        const itemLines = cartItems
          .map((item) => {
            const varText =
              item.selectedVariants.length > 0
                ? ` (${item.selectedVariants.map((v) => v.name).join(", ")})`
                : "";
            const noteText = item.notes ? `\n   _Catatan: ${item.notes}_` : "";
            return `• ${item.quantity}x ${item.productName}${varText} — ${formatRupiah(
              item.unitPrice * item.quantity
            )}${noteText}`;
          })
          .join("\n");

        const message = [
          `Halo *${store.name}*, saya mau pesan:`,
          `No. Pesanan: *${invoiceNumber}*`,
          `Nama: ${customerName.trim()}`,
          `Tipe: ${typeLabel}${
            tableOrAddress.trim() ? ` (${tableOrAddress.trim()})` : ""
          }`,
          "",
          "*Rincian Pesanan:*",
          itemLines,
          "",
          `Subtotal: ${formatRupiah(subtotal)}`,
          extraFee > 0 ? `Biaya Kemasan: ${formatRupiah(extraFee)}` : null,
          `*Total: ${formatRupiah(totalAmount)}*`,
          `Pembayaran: Bayar di Kasir / Konfirmasi WA`,
          "",
          `Pantau status pesanan:\n${window.location.origin}/${slug}/order/${invoiceNumber}`,
        ]
          .filter((line) => line !== null)
          .join("\n");

        const waUrl = `https://wa.me/${normalizeWaNumber(
          store.whatsapp_number
        )}?text=${encodeURIComponent(message)}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
      }

      saveInvoiceToHistory(invoiceNumber);
      clearCart();
      router.push(`/${slug}/order/${invoiceNumber}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memesan."
      );
      setSubmitting(false);
    }
  };

  if (!mounted || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="mx-auto flex min-h-screen max-w-[430px] flex-col items-center justify-center bg-stone-50 p-6 text-center">
        <p className="text-sm font-semibold text-stone-700">
          Toko tidak ditemukan.
        </p>
        <Link
          href={`/${slug}`}
          className="mt-3 text-xs font-semibold text-red-600 underline"
        >
          Kembali ke menu
        </Link>
        <CustomerBottomNav slug={slug} active="checkout" />
      </div>
    );
  }

  // Gate wajib login sebelum checkout
  if (!user) {
    return (
      <div className="min-h-screen bg-stone-100">
        <div className="mx-auto flex min-h-screen max-w-[430px] flex-col bg-stone-50 pb-24 shadow-sm">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200/70 bg-white px-4 py-3.5">
            <Link
              href={`/${slug}`}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
              aria-label="Kembali"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-stone-900">
                Checkout Pesanan
              </h1>
              <p className="text-xs text-stone-500">{store.name}</p>
            </div>
          </header>

          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Lock className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-base font-bold text-stone-900">
              Masuk Dulu untuk Checkout
            </h2>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-stone-500">
              Login dengan akun Google agar pesananmu tercatat rapi, bisa lacak
              kurir, dan riwayat tersimpan aman. Keranjangmu tetap tersimpan!
            </p>
            {cartItems.length > 0 && (
              <span className="mt-3 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                {cartItems.reduce((s, i) => s + i.quantity, 0)} item siap
                dipesan • {formatRupiah(subtotal)}
              </span>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleLogin()}
              className="mt-5 flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50"
            >
              {authBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Masuk dengan Google
            </button>
          </div>

          <CustomerBottomNav slug={slug} active="checkout" />
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-stone-100">
        <div className="mx-auto flex min-h-screen max-w-[430px] flex-col items-center justify-center bg-stone-50 p-6 pb-24 text-center shadow-sm">
          <ShoppingBag className="h-10 w-10 text-stone-300" />
          <h1 className="mt-3 text-base font-bold text-stone-900">
            Keranjangmu masih kosong
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Pilih menu favoritmu dulu sebelum lanjut checkout.
          </p>
          <Link
            href={`/${slug}`}
            className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
          >
            Lihat Menu
          </Link>
          <CustomerBottomNav slug={slug} active="checkout" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-40 shadow-sm">
        {/* Header */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200/70 bg-white px-4 py-3.5">
          <Link
            href={`/${slug}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-base font-bold text-stone-900">
              Checkout Pesanan
            </h1>
            <p className="text-xs text-stone-500">{store.name}</p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 p-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Ringkasan Item */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">
              Ringkasan Item ({cartItems.reduce((s, i) => s + i.quantity, 0)})
            </h2>
            <div className="mt-3 divide-y divide-stone-100">
              {cartItems.map((item) => (
                <div
                  key={item.cartKey}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900">
                      {item.quantity}x {item.productName}
                    </p>
                    {item.selectedVariants.length > 0 && (
                      <p className="text-xs text-stone-500">
                        {item.selectedVariants.map((v) => v.name).join(", ")}
                      </p>
                    )}
                    {item.notes && (
                      <p className="mt-0.5 text-xs italic text-stone-400">
                        “{item.notes}”
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-sm font-bold text-stone-900">
                    {formatRupiah(item.unitPrice * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Tipe Pesanan */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">Tipe Pesanan</h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { id: "dine_in" as OrderType, label: "Makan Sini", icon: Utensils },
                { id: "takeaway" as OrderType, label: "Bungkus", icon: ShoppingBag },
                { id: "delivery" as OrderType, label: "Antar", icon: Bike },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = orderType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOrderType(opt.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-semibold transition ${
                      active
                        ? "border-red-500 bg-red-50 text-red-700"
                        : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Data Pemesan */}
          <section className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">Data Pemesan</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm text-stone-900 outline-none focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                Nomor WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm text-stone-900 outline-none focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">
                {orderType === "dine_in"
                  ? "Nomor Meja *"
                  : orderType === "delivery"
                    ? "Alamat Pengantaran Lengkap *"
                    : "Perkiraan Jam Ambil (Opsional)"}
              </label>
              <input
                type="text"
                value={tableOrAddress}
                onChange={(e) => setTableOrAddress(e.target.value)}
                placeholder={
                  orderType === "dine_in"
                    ? "Contoh: Meja 04"
                    : orderType === "delivery"
                      ? "Jl. Melati No. 12, patokan dekat masjid"
                      : "Contoh: Ambil jam 19:30"
                }
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm text-stone-900 outline-none focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
              />
              {orderType === "delivery" && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handlePickLocation}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                      customerLat !== null
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    } ${locating ? "cursor-not-allowed opacity-70" : ""}`}
                  >
                    <MapPin className="h-4 w-4" />
                    {locating
                      ? "Mencari alamat dari GPS..."
                      : customerLat !== null
                        ? `Lokasi GPS tersimpan (${customerLat.toFixed(4)}, ${customerLng?.toFixed(4)})`
                        : "Pakai Lokasi GPS Saat Ini (Opsional)"}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Metode Pembayaran */}
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <h2 className="text-sm font-bold text-stone-900">
              Metode Pembayaran
            </h2>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("cash_wa")}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  paymentMethod === "cash_wa"
                    ? "border-red-500 bg-red-50"
                    : "border-stone-200 hover:bg-stone-50"
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    Bayar di Kasir / WhatsApp
                  </p>
                  <p className="text-xs text-stone-500">
                    Langsung kirim format order ke WA kasir
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("qris")}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  paymentMethod === "qris"
                    ? "border-red-500 bg-red-50"
                    : "border-stone-200 hover:bg-stone-50"
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    QRIS / E-Wallet
                  </p>
                  <p className="text-xs text-stone-500">
                    Konfirmasi QRIS di halaman status pesanan
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Rincian Biaya */}
          <section className="space-y-2 rounded-2xl border border-stone-200/80 bg-white p-4 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span className="font-medium text-stone-900">
                {formatRupiah(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>
                Biaya Kemasan{" "}
                <span className="text-xs text-stone-400">
                  ({orderType === "dine_in" ? "Makan sini gratis" : "Takeaway/Antar"})
                </span>
              </span>
              <span className="font-medium text-stone-900">
                {extraFee > 0 ? formatRupiah(extraFee) : "Gratis"}
              </span>
            </div>
            <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-bold text-stone-900">
              <span>Total Bayar</span>
              <span className="text-red-600">{formatRupiah(totalAmount)}</span>
            </div>
          </section>

          {/* Tombol Sticky Submit (di atas navbar bawah) */}
          <div className="fixed right-0 bottom-[64px] left-0 z-30 mx-auto max-w-[430px] border-t border-stone-200/70 bg-white px-4 py-3">
            <button
              type="submit"
              disabled={submitting || !store.is_open}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-red-500/25 transition hover:bg-red-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memproses Pesanan...
                </>
              ) : (
                "Checkout Sekarang!!"
              )}
            </button>
          </div>
        </form>

        <CustomerBottomNav slug={slug} active="checkout" />
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-red-500" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
