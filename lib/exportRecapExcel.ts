import * as XLSX from "xlsx";

export interface RecapOrderItem {
  product_name: string;
  unit_price: number;
  quantity: number;
  selected_variants?: { name?: string; option?: string; label?: string }[] | null;
  notes?: string | null;
}

export interface RecapOrder {
  invoice_number: string;
  customer_name: string;
  customer_phone: string | null;
  order_type: string;
  table_or_address: string | null;
  subtotal: number;
  extra_fee: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
  items: RecapOrderItem[];
}

export interface RecapMenuSummary {
  product_name: string;
  total_qty: number;
  total_revenue: number;
}

export interface RecapReview {
  invoice_number: string;
  customer_name: string;
  rating: number;
  review_message: string | null;
  reviewed_at: string | null;
}

export interface DailyRecapRow {
  id: string;
  store_id: string;
  recap_date: string;
  total_orders: number;
  completed_orders: number;
  total_revenue: number;
  paid_revenue: number;
  avg_rating: number | null;
  total_reviews: number;
  file_name: string;
  snapshot_data: {
    store_name?: string;
    recap_at?: string;
    orders?: RecapOrder[];
    menu_summary?: RecapMenuSummary[];
    reviews?: RecapReview[];
  };
  created_at: string;
}

function formatDateTimeID(iso?: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatOrderType(t: string): string {
  if (t === "dine_in") return "Makan di Tempat";
  if (t === "takeaway") return "Bungkus / Takeaway";
  if (t === "delivery") return "Antar / Delivery";
  return t;
}

function formatPaymentMethod(m: string): string {
  if (m === "qris") return "QRIS / E-Wallet";
  if (m === "cash_wa") return "Tunai / WhatsApp";
  return m;
}

function formatPaymentStatus(s: string): string {
  if (s === "paid") return "Lunas";
  if (s === "unpaid") return "Belum Lunas";
  return s;
}

function formatOrderStatus(s: string): string {
  if (s === "pending") return "Menunggu";
  if (s === "cooking") return "Dimasak";
  if (s === "ready") return "Siap";
  if (s === "completed") return "Selesai";
  if (s === "cancelled") return "Dibatalkan";
  return s;
}

export function downloadDailyRecapExcel(recap: DailyRecapRow): void {
  const wb = XLSX.utils.book_new();
  const snap = recap.snapshot_data || {};
  const orders = snap.orders ?? [];
  const menuSummary = snap.menu_summary ?? [];
  const reviews = snap.reviews ?? [];

  // Sheet 1: Ringkasan
  const ringkasanRows = [
    { Keterangan: "Nama Toko", Nilai: snap.store_name ?? "-" },
    { Keterangan: "Tanggal Rekap", Nilai: recap.recap_date },
    { Keterangan: "Waktu Arsip", Nilai: formatDateTimeID(recap.created_at) },
    { Keterangan: "Total Pesanan", Nilai: recap.total_orders },
    { Keterangan: "Pesanan Selesai", Nilai: recap.completed_orders },
    { Keterangan: "Total Omzet (Valid)", Nilai: recap.total_revenue },
    { Keterangan: "Omzet Sudah Lunas", Nilai: recap.paid_revenue },
    { Keterangan: "Total Ulasan", Nilai: recap.total_reviews },
    {
      Keterangan: "Rata-rata Rating",
      Nilai: recap.avg_rating !== null ? Number(recap.avg_rating) : "-",
    },
  ];
  const wsRingkasan = XLSX.utils.json_to_sheet(ringkasanRows);
  wsRingkasan["!cols"] = [{ wch: 24 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsRingkasan, "Ringkasan");

  // Sheet 2: Menu Terlaris
  const menuRows =
    menuSummary.length > 0
      ? menuSummary.map((m, idx) => ({
          No: idx + 1,
          "Nama Menu": m.product_name,
          "Terjual (Porsi)": m.total_qty,
          "Total Pendapatan (Rp)": m.total_revenue,
        }))
      : [{ No: "-", "Nama Menu": "Tidak ada data", "Terjual (Porsi)": 0, "Total Pendapatan (Rp)": 0 }];
  const wsMenu = XLSX.utils.json_to_sheet(menuRows);
  wsMenu["!cols"] = [{ wch: 6 }, { wch: 30 }, { wch: 16 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsMenu, "Menu Terlaris");

  // Sheet 3: Semua Pesanan
  const orderRows =
    orders.length > 0
      ? orders.map((o) => {
          const itemText = (o.items ?? [])
            .map((it) => {
              const vars = (it.selected_variants ?? [])
                .map((v) => v.option || v.label || v.name || "")
                .filter(Boolean)
                .join(", ");
              const note = it.notes ? ` [Catatan: ${it.notes}]` : "";
              return `${it.quantity}x ${it.product_name}${vars ? ` (${vars})` : ""}${note}`;
            })
            .join(" | ");
          return {
            "No. Invoice": o.invoice_number,
            Waktu: formatDateTimeID(o.created_at),
            "Nama Pemesan": o.customer_name,
            "No. WhatsApp": o.customer_phone ?? "-",
            "Tipe Pesanan": formatOrderType(o.order_type),
            "Meja / Alamat": o.table_or_address ?? "-",
            "Rincian Item": itemText || "-",
            "Metode Bayar": formatPaymentMethod(o.payment_method),
            "Status Bayar": formatPaymentStatus(o.payment_status),
            "Status Pesanan": formatOrderStatus(o.order_status),
            "Subtotal (Rp)": o.subtotal,
            "Biaya Tambahan (Rp)": o.extra_fee,
            "Total (Rp)": o.total_amount,
          };
        })
      : [{ "No. Invoice": "Tidak ada pesanan" }];
  const wsOrders = XLSX.utils.json_to_sheet(orderRows);
  wsOrders["!cols"] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 24 },
    { wch: 44 },
    { wch: 16 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsOrders, "Pesanan");

  // Sheet 4: Ulasan Pelanggan
  const reviewRows =
    reviews.length > 0
      ? reviews.map((r) => ({
          "No. Invoice": r.invoice_number,
          "Nama Pelanggan": r.customer_name,
          "Rating (1-5)": r.rating,
          "Pesan / Komentar": r.review_message ?? "-",
          Waktu: formatDateTimeID(r.reviewed_at),
        }))
      : [{ "No. Invoice": "Tidak ada ulasan" }];
  const wsReviews = XLSX.utils.json_to_sheet(reviewRows);
  wsReviews["!cols"] = [
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
    { wch: 40 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsReviews, "Ulasan Pelanggan");

  const safeName = recap.file_name.endsWith(".xlsx")
    ? recap.file_name
    : `${recap.file_name}.xlsx`;
  XLSX.writeFile(wb, safeName);
}
