"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  X,
  UtensilsCrossed,
  ClipboardList,
  BarChart3,
  Loader2,
  Flame,
  History,
} from "lucide-react";
import {
  supabase,
  formatRupiah,
  type Store,
  type Category,
  type Product,
} from "@/lib/supabase";

export default function AdminMenuPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCatId, setActiveCatId] = useState<string>("all");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Tambah Menu Baru
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [saving, setSaving] = useState(false);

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

      const [{ data: catData }, { data: prodData }] = await Promise.all([
        supabase
          .from("categories")
          .select("*")
          .eq("store_id", storeData.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("products")
          .select("*")
          .eq("store_id", storeData.id)
          .order("created_at", { ascending: false }),
      ]);

      if (!active) return;
      const cats = (catData as Category[]) ?? [];
      setCategories(cats);
      if (cats.length > 0) setCategoryId(cats[0].id);
      setProducts((prodData as Product[]) ?? []);
      setLoading(false);
    }

    void init();
    return () => {
      active = false;
    };
  }, [router]);

  const filteredProducts = useMemo(() => {
    if (activeCatId === "all") return products;
    return products.filter((p) => p.category_id === activeCatId);
  }, [products, activeCatId]);

  const handleToggleAvailable = async (product: Product) => {
    setTogglingId(product.id);
    const nextVal = !product.is_available;
    const { error } = await supabase
      .from("products")
      .update({ is_available: nextVal })
      .eq("id", product.id);
    if (!error) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, is_available: nextVal } : p
        )
      );
    }
    setTogglingId(null);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !categoryId || !name.trim() || !price) return;

    const numericPrice = Math.max(0, Math.round(Number(price)));
    setSaving(true);

    const { data, error } = await supabase
      .from("products")
      .insert({
        store_id: store.id,
        category_id: categoryId,
        name: name.trim(),
        description: description.trim() || null,
        price: numericPrice,
        image_url: imageUrl.trim() || null,
        is_available: true,
        is_best_seller: isBestSeller,
      })
      .select("*")
      .single();

    if (!error && data) {
      setProducts((prev) => [data as Product, ...prev]);
      setName("");
      setPrice("");
      setDescription("");
      setImageUrl("");
      setIsBestSeller(false);
      setShowAddModal(false);
    }
    setSaving(false);
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Hapus menu "${product.name}"?`)) return;
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);
    if (!error) {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-24 shadow-sm">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-bold text-stone-900">
                Kelola Menu & Stok
              </h1>
              <p className="text-xs text-stone-500">
                {products.length} menu terdaftar • 1-klik ubah stok
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-600"
            >
              <Plus className="h-4 w-4" />
              Menu Baru
            </button>
          </div>

          {/* Filter Kategori */}
          <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => setActiveCatId("all")}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                activeCatId === "all"
                  ? "bg-red-600 text-white"
                  : "border border-stone-200 bg-white text-stone-600"
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCatId(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  activeCatId === cat.id
                    ? "bg-red-600 text-white"
                    : "border border-stone-200 bg-white text-stone-600"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </header>

        {/* Daftar Menu */}
        <main className="space-y-2.5 p-4">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-12 text-center">
              <UtensilsCrossed className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm font-semibold text-stone-600">
                Belum ada menu di kategori ini
              </p>
            </div>
          ) : (
            filteredProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p
                      className={`truncate text-sm font-bold ${
                        product.is_available
                          ? "text-stone-900"
                          : "text-stone-400 line-through"
                      }`}
                    >
                      {product.name}
                    </p>
                    {product.is_best_seller && (
                      <Flame className="h-3.5 w-3.5 shrink-0 text-red-500" />
                    )}
                  </div>
                  <p className="text-xs font-semibold text-red-600">
                    {formatRupiah(product.price)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {/* Toggle 1-Klik Tersedia / Habis */}
                  <button
                    type="button"
                    disabled={togglingId === product.id}
                    onClick={() => handleToggleAvailable(product)}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      product.is_available
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-red-50 text-red-700 ring-1 ring-red-200"
                    } disabled:opacity-50`}
                  >
                    {product.is_available ? "Tersedia" : "Habis"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(product)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Hapus menu"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </main>

        {/* Bottom Sheet Tambah Menu Baru */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px]">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0"
              aria-label="Tutup"
            />
            <form
              onSubmit={handleAddProduct}
              className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="flex items-center justify-between pb-1">
                <h2 className="text-base font-bold text-stone-900">
                  Tambah Menu Baru
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Nama Menu *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Nasi Goreng Kampung"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-red-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Kategori *
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-sm outline-none focus:border-red-500 focus:bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Harga (Rp) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="20000"
                    className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm outline-none focus:border-red-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Bahan utama atau ukuran porsi..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs outline-none focus:border-red-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Link Foto Menu (Opsional)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs outline-none focus:border-red-500 focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                  className="h-4 w-4 rounded accent-red-500"
                />
                Tandai sebagai Menu Terlaris
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-600 disabled:bg-stone-300"
              >
                {saving ? "Menyimpan..." : "Simpan Menu"}
              </button>
            </form>
          </div>
        )}

        {/* Navigasi Bawah Admin */}
        <nav className="fixed right-0 bottom-0 left-0 z-30 mx-auto grid max-w-[430px] grid-cols-4 border-t border-stone-200 bg-white py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Link
            href="/admin/orders"
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-stone-400 hover:text-stone-700"
          >
            <ClipboardList className="h-5 w-5" />
            Pesanan
          </Link>
          <Link
            href="/admin/menu"
            className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-red-600"
          >
            <UtensilsCrossed className="h-5 w-5" />
            Menu
          </Link>
          <Link
            href="/admin/reports"
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-stone-400 hover:text-stone-700"
          >
            <BarChart3 className="h-5 w-5" />
            Rekap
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
