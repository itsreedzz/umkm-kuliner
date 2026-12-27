import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local"
  );
}

export const supabase = createClient(supabaseUrl, supabaseKey);

// --- Tipe Data Sesuai 6 Tabel PostgreSQL ---
export interface Store {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  whatsapp_number: string;
  is_open: boolean;
  packaging_fee: number;
  created_at: string;
  qris_image_url?: string | null;
  qris_note?: string | null;
}

export interface Category {
  id: string;
  store_id: string;
  name: string;
  sort_order: number;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  group_name: string;
  name: string;
  additional_price: number;
  is_required: boolean;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_available: boolean;
  is_best_seller: boolean;
  created_at: string;
  product_variants?: ProductVariant[];
}

export interface SelectedVariant {
  group: string;
  name: string;
  price: number;
}

export type OrderType = "dine_in" | "takeaway" | "delivery";
export type PaymentMethod = "qris" | "ewallet" | "cash_wa";
export type PaymentStatus = "unpaid" | "paid" | "expired";
export type OrderStatus =
  | "pending"
  | "cooking"
  | "ready"
  | "completed"
  | "cancelled";

export interface Order {
  id: string;
  store_id: string;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  order_type: OrderType;
  table_or_address: string | null;
  subtotal: number;
  extra_fee: number;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  created_at: string;
  user_id?: string | null;
  customer_lat?: number | null;
  customer_lng?: number | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_updated_at?: string | null;
  rating?: number | null;
  review_message?: string | null;
  reviewed_at?: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  selected_variants: SelectedVariant[];
  notes: string | null;
}

// Helper format Rupiah (integer -> "Rp22.000")
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
