"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Loader2,
  LogOut,
  LogIn,
  ChevronRight,
  Star,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  supabase,
  formatRupiah,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/supabase";
import { getSavedInvoices } from "@/lib/orderHistory";

interface OrderSummary {
  invoice_number: string;
  total_amount: number;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  created_at: string;
  rating?: number | null;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Menunggu",
  cooking: "Dimasak",
  ready: "Siap Diambil/Diantar",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function CustomerOrdersContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"active" | "done">("active");

  useEffect(() => {
    let active = true;

    async function loadData() {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();

      if (!active) return;
      setUser(currentUser);

      if (currentUser) {
        const { data } = await supabase.rpc("get_my_orders");
        if (!active) return;
        setOrders((data as OrderSummary[]) ?? []);
      } else {
        const invoices = getSavedInvoices();
        const results = await Promise.all(
          invoices.map(async (inv) => {
            const { data } = await supabase.rpc("get_order_by_invoice", {
              p_invoice: inv,
            });
            return data as OrderSummary | null;
          })
        );
        if (!active) return;
        setOrders(results.filter((r): r is OrderSummary => Boolean(r)));
      }
      setLoading(false);
    }

    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/${slug}/order`,
      },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  const activeOrders = orders.filter((o) =>
    ["pending", "cooking", "ready"].includes(o.order_status)
  );
  const doneOrders = orders.filter((o) =>
    ["completed", "cancelled"].includes(o.order_status)
  );
  const list = tab === "active" ? activeOrders : doneOrders;

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-10 shadow-sm">
        {/* Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200/70 bg-white px-4 py-3.5">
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
                Pesanan Saya
              </h1>
              <p className="text-xs text-stone-500">
                {user ? user.email : "Tersimpan di perangkat ini"}
              </p>
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 text-stone-500 hover:bg-red-50 hover:text-red-600"
              aria-label="Keluar akun"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </header>

        <div className="space-y-4 p-4">
          {/* Kartu Login Google jika belum masuk */}
          {!user && (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
              <p className="text-xs font-semibold text-stone-800">
                Simpan riwayat pesanan di akun Google-mu
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Pantau pesanan belum dibayar dari perangkat mana saja.
              </p>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800 shadow-2xs hover:bg-stone-50"
              >
                <LogIn className="h-4 w-4 text-orange-500" />
                Lanjutkan dengan Google
              </button>
            </div>
          )}

          {/* Tab Belum Selesai vs Selesai */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-200/60 p-1">
            <button
              type="button"
              onClick={() => setTab("active")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === "active"
                  ? "bg-white text-orange-600 shadow-xs"
                  : "text-stone-600"
              }`}
            >
              Aktif / Belum Bayar ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("done")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === "done"
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-600"
              }`}
            >
              Selesai ({doneOrders.length})
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
            </div>
          ) : list.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-12 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm font-semibold text-stone-600">
                Belum ada pesanan di tab ini
              </p>
              <Link
                href={`/${slug}/order`}
                className="mt-4 inline-block rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white"
              >
                Mulai Pesan
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {list.map((order) => (
                <Link
                  key={order.invoice_number}
                  href={`/${slug}/order/${order.invoice_number}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-3.5 transition hover:border-orange-300"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-orange-600">
                        {order.invoice_number}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          order.payment_status === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {order.payment_status === "paid" ? "Lunas" : "Belum Bayar"}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                      {order.order_status === "completed" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-orange-500" />
                      )}
                      {STATUS_LABEL[order.order_status]}
                      {order.rating && (
                        <span className="inline-flex items-center gap-0.5 text-amber-500">
                          • <Star className="h-3 w-3 fill-amber-400" /> {order.rating}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-stone-900">
                      {formatRupiah(order.total_amount)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CustomerOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
        </div>
      }
    >
      <CustomerOrdersContent />
    </Suspense>
  );
}
