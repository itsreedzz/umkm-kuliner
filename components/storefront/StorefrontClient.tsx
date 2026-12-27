"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Search,
  Clock,
  Flame,
  Plus,
  Minus,
  ShoppingBag,
  UtensilsCrossed,
  X,
  ChevronLeft,
  ChevronRight,
  QrCode,
} from "lucide-react";
import {
  formatRupiah,
  type Store,
  type Category,
  type Product,
  type ProductVariant,
  type SelectedVariant,
} from "@/lib/supabase";
import { useCartStore } from "@/store/useCartStore";

interface StorefrontClientProps {
  store: Store;
  categories: Category[];
  products: Product[];
}

export default function StorefrontClient({
  store,
  categories,
  products,
}: StorefrontClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [logoError, setLogoError] = useState(false);
  const bestSellerRef = useRef<HTMLDivElement | null>(null);

  const items = useCartStore((state) => state.items);
  const storeSlug = useCartStore((state) => state.storeSlug);
  const addItem = useCartStore((state) => state.addItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);

  // Hindari hydration mismatch karena Zustand persist membaca localStorage
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isSameStore = mounted && storeSlug === store.slug;
  const cartItems = isSameStore ? items : [];
  const totalItems = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = cartItems.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  const bestSellers = useMemo(
    () => products.filter((p) => p.is_best_seller && p.is_available),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchCat =
        activeCategoryId === "all" || product.category_id === activeCategoryId;
      const matchQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        (product.description ?? "").toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, activeCategoryId, searchQuery]);

  // Hitung jumlah per produk yang sudah ada di keranjang
  const getProductCartQty = (productId: string) =>
    cartItems
      .filter((i) => i.productId === productId)
      .reduce((sum, i) => sum + i.quantity, 0);

  const handleQuickAdd = (product: Product) => {
    if (!store.is_open || !product.is_available) return;
    const hasVariants = (product.product_variants?.length ?? 0) > 0;
    if (hasVariants) {
      setSelectedProduct(product);
      return;
    }
    addItem({
      storeSlug: store.slug,
      productId: product.id,
      productName: product.name,
      imageUrl: product.image_url,
      basePrice: product.price,
      selectedVariants: [],
      notes: "",
      quantity: 1,
    });
  };

  const handleQuickDecrease = (product: Product) => {
    const matching = cartItems.filter((i) => i.productId === product.id);
    if (matching.length === 0) return;
    const last = matching[matching.length - 1];
    updateQuantity(last.cartKey, -1);
  };

  const scrollBestSellers = (dir: "left" | "right") => {
    const el = bestSellerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "right" ? 180 : -180, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-stone-100">
      {/* Frame Mobile-First 390–430px terpusat di desktop */}
      <div className="relative mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-32 shadow-sm">
        {/* 1. Hero Banner Gradasi Merah + Logo Bulat */}
        <header className="bg-white pb-4 shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
          {/* Banner Gradasi */}
          <div className="relative z-0 h-28 w-full overflow-hidden bg-gradient-to-br from-red-600 via-red-600 to-red-800 px-4 pt-4">
            {/* Aksen lingkaran halus dekoratif */}
            <div className="pointer-events-none absolute -top-10 -right-8 h-36 w-36 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-12 left-10 h-28 w-28 rounded-full bg-red-400/20" />

            <div className="relative z-10 flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm ${
                  store.is_open
                    ? "bg-white/95 text-emerald-700"
                    : "bg-white/95 text-red-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    store.is_open ? "bg-emerald-500" : "bg-red-600"
                  }`}
                />
                {store.is_open ? "Buka Sekarang" : "Tutup Sementara"}
              </span>

              <Link
                href={`/${store.slug}/order`}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/95 text-red-600 shadow-sm transition hover:bg-white active:scale-95"
                aria-label="Pesanan Saya"
                title="Pesanan Saya"
              >
                <ShoppingBag className="h-4 w-4" />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-900 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {totalItems}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Info Toko + Logo Bulat Overlap (z-10 agar tidak terpotong) */}
          <div className="px-4">
            <div className="relative z-10 flex items-end justify-between gap-3">
              <div className="-mt-8 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-md ring-4 ring-white">
                {!logoError ? (
                  <img
                    src="/icon.png"
                    alt={store.name}
                    className="h-full w-full object-cover"
                    onError={() => setLogoError(true)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-red-600 to-red-700 text-white">
                    <UtensilsCrossed className="h-7 w-7" />
                  </div>
                )}
              </div>

              <Link
                href={`/${store.slug}/order`}
                className="mb-1 inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-[11px] font-semibold text-stone-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                Pesanan Saya
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-2.5">
              <h1 className="text-xl font-bold tracking-tight text-stone-900">
                {store.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-red-500" />
                  Estimasi ±15–20 mnt
                </span>
                <span className="inline-flex items-center gap-1">
                  <QrCode className="h-3.5 w-3.5 text-red-500" />
                  Dukung QRIS &amp; Tunai
                </span>
              </div>
            </div>

            {!store.is_open && (
              <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                Toko sedang tutup sementara. Kamu tetap bisa melihat daftar menu.
              </div>
            )}

            {/* Bilah Pencarian */}
            <div className="relative mt-3.5">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari menu favoritmu..."
                className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pr-9 pl-10 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* 2. Menu Terlaris (Scroll mulus + tombol panah) */}
        {!searchQuery && bestSellers.length > 0 && (
          <section className="mt-4 px-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className="h-4 w-4 fill-red-500 text-red-500" />
                <h2 className="text-sm font-bold text-stone-900">
                  Menu Terlaris
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollBestSellers("left")}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:border-red-200 hover:text-red-600 active:scale-95"
                  aria-label="Geser ke kiri"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBestSellers("right")}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:border-red-200 hover:text-red-600 active:scale-95"
                  aria-label="Geser ke kanan"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div
              ref={bestSellerRef}
              className="-mx-4 flex touch-pan-x gap-3 overflow-x-auto scroll-smooth px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {bestSellers.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedProduct(item)}
                  className="flex w-40 shrink-0 flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white text-left shadow-xs transition hover:border-red-200 active:scale-[0.98]"
                >
                  <div className="relative flex h-28 w-full items-center justify-center bg-red-50">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    ) : (
                      <UtensilsCrossed className="h-7 w-7 text-red-300" />
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-red-600/95 px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                      <Flame className="h-2.5 w-2.5 fill-white" />
                      Terlaris
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <p className="line-clamp-2 min-h-[2rem] text-xs font-semibold leading-snug text-stone-900">
                      {item.name}
                    </p>
                    <p className="mt-1.5 text-xs font-bold text-red-600">
                      {formatRupiah(item.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. StickyCategoryTabs */}
        <nav className="sticky top-0 z-20 mt-3 border-b border-stone-200/70 bg-stone-50/95 px-4 py-2.5 backdrop-blur-sm">
          <div className="-mx-4 flex touch-pan-x gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setActiveCategoryId("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeCategoryId === "all"
                  ? "bg-red-600 text-white shadow-sm"
                  : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeCategoryId === cat.id
                    ? "bg-red-600 text-white shadow-sm"
                    : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </nav>

        {/* 4. Daftar Menu (MenuCard) */}
        <main className="space-y-3 px-4 pt-3">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-12 text-center">
              <UtensilsCrossed className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm font-medium text-stone-600">
                Menu tidak ditemukan
              </p>
              <p className="text-xs text-stone-400">
                Coba kata kunci atau kategori lain.
              </p>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const qty = getProductCartQty(product.id);
              const disabled = !store.is_open || !product.is_available;

              return (
                <MenuCard
                  key={product.id}
                  product={product}
                  quantity={qty}
                  disabled={disabled}
                  onOpenDetail={() => setSelectedProduct(product)}
                  onAdd={() => handleQuickAdd(product)}
                  onDecrease={() => handleQuickDecrease(product)}
                />
              );
            })
          )}
        </main>

        {/* 5. FloatingCartBar */}
        {totalItems > 0 && (
          <div className="pointer-events-none fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-[430px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Link
              href={`/${store.slug}/checkout`}
              className="pointer-events-auto flex items-center justify-between rounded-2xl bg-gradient-to-r from-red-600 to-red-700 px-4 py-3.5 text-white shadow-xl shadow-red-600/30 ring-1 ring-white/15 transition hover:from-red-700 hover:to-red-800 active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                  <ShoppingBag className="h-5 w-5" />
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-red-600 shadow-xs">
                    {totalItems}
                  </span>
                </div>
                <div className="leading-tight">
                  <p className="text-[11px] font-medium text-red-100">
                    {totalItems} item di keranjang
                  </p>
                  <p className="text-sm font-bold">{formatRupiah(subtotal)}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
                Checkout
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        )}

        {/* 6. VariantBottomSheet */}
        {selectedProduct && (
          <VariantBottomSheet
            store={store}
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={(selectedVariants, notes, qty) => {
              addItem({
                storeSlug: store.slug,
                productId: selectedProduct.id,
                productName: selectedProduct.name,
                imageUrl: selectedProduct.image_url,
                basePrice: selectedProduct.price,
                selectedVariants,
                notes,
                quantity: qty,
              });
              setSelectedProduct(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 MenuCard                                   */
/* -------------------------------------------------------------------------- */
function MenuCard({
  product,
  quantity,
  disabled,
  onOpenDetail,
  onAdd,
  onDecrease,
}: {
  product: Product;
  quantity: number;
  disabled: boolean;
  onOpenDetail: () => void;
  onAdd: () => void;
  onDecrease: () => void;
}) {
  const hasVariants = (product.product_variants?.length ?? 0) > 0;

  return (
    <div
      className={`flex gap-3 rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition ${
        !product.is_available ? "opacity-60" : "hover:border-red-100"
      }`}
    >
      {/* Foto persegi 88x88px */}
      <button
        type="button"
        onClick={onOpenDetail}
        className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-red-50"
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <UtensilsCrossed className="h-7 w-7 text-red-300" />
        )}
        {product.is_best_seller && product.is_available && (
          <span
            className="absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow-xs"
            title="Menu Terlaris"
          >
            <Flame className="h-3 w-3 fill-white" />
          </span>
        )}
        {!product.is_available && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-bold text-white">
            Habis
          </span>
        )}
      </button>

      {/* Detail Menu */}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <button type="button" onClick={onOpenDetail} className="text-left">
          <h3 className="line-clamp-1 text-sm font-bold text-stone-900">
            {product.name}
          </h3>
          {product.description && (
            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-stone-500">
              {product.description}
            </p>
          )}
        </button>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-stone-900">
              {formatRupiah(product.price)}
            </p>
            {hasVariants && (
              <p className="text-[10px] text-stone-400">Bisa pilih varian</p>
            )}
          </div>

          {quantity > 0 ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-1.5 py-1">
              <button
                type="button"
                onClick={onDecrease}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-red-600 shadow-xs active:scale-95"
                aria-label="Kurangi jumlah"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-4 text-center text-xs font-bold text-red-700">
                {quantity}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={onAdd}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white active:scale-95 disabled:opacity-40"
                aria-label="Tambah jumlah"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={onAdd}
              className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            VariantBottomSheet                              */
/* -------------------------------------------------------------------------- */
function VariantBottomSheet({
  store,
  product,
  onClose,
  onAddToCart,
}: {
  store: Store;
  product: Product;
  onClose: () => void;
  onAddToCart: (variants: SelectedVariant[], notes: string, qty: number) => void;
}) {
  // Kelompokkan varian berdasarkan group_name
  const groups = useMemo(() => {
    const map = new Map<
      string,
      { isRequired: boolean; options: ProductVariant[] }
    >();
    for (const v of product.product_variants ?? []) {
      const existing = map.get(v.group_name);
      if (existing) {
        existing.options.push(v);
        existing.isRequired = existing.isRequired || v.is_required;
      } else {
        map.set(v.group_name, { isRequired: v.is_required, options: [v] });
      }
    }
    return Array.from(map.entries());
  }, [product.product_variants]);

  // Default: otomatis pilih opsi pertama untuk grup wajib
  const [selectedMap, setSelectedMap] = useState<
    Record<string, ProductVariant[]>
  >(() => {
    const init: Record<string, ProductVariant[]> = {};
    for (const [groupName, info] of groups) {
      if (info.isRequired && info.options.length > 0) {
        init[groupName] = [info.options[0]];
      } else {
        init[groupName] = [];
      }
    }
    return init;
  });

  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState(1);

  const selectedVariants: SelectedVariant[] = Object.entries(selectedMap).flatMap(
    ([group, list]) =>
      list.map((v) => ({ group, name: v.name, price: v.additional_price }))
  );

  const extraPrice = selectedVariants.reduce((sum, v) => sum + v.price, 0);
  const totalPrice = (product.price + extraPrice) * qty;
  const disabled = !store.is_open || !product.is_available;

  const toggleOption = (
    groupName: string,
    option: ProductVariant,
    isRequired: boolean
  ) => {
    setSelectedMap((prev) => {
      const current = prev[groupName] ?? [];
      if (isRequired) {
        return { ...prev, [groupName]: [option] };
      }
      const exists = current.some((o) => o.id === option.id);
      return {
        ...prev,
        [groupName]: exists
          ? current.filter((o) => o.id !== option.id)
          : [...current, option],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px]">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0"
        aria-label="Tutup modal"
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-2xl">
        {/* Handle bar */}
        <div className="flex items-center justify-between border-b border-stone-100 px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-stone-900">
              {product.name}
            </h3>
            <p className="text-xs font-semibold text-red-600">
              {formatRupiah(product.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Isi scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {product.description && (
            <p className="text-xs leading-relaxed text-stone-500">
              {product.description}
            </p>
          )}

          {groups.map(([groupName, info]) => {
            const chosen = selectedMap[groupName] ?? [];
            return (
              <div key={groupName}>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-stone-900">
                    {groupName}
                  </h4>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      info.isRequired
                        ? "bg-red-100 text-red-700"
                        : "bg-stone-100 text-stone-500"
                    }`}
                  >
                    {info.isRequired ? "Wajib pilih 1" : "Opsional"}
                  </span>
                </div>
                <div className="space-y-2">
                  {info.options.map((opt) => {
                    const checked = chosen.some((c) => c.id === opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          toggleOption(groupName, opt, info.isRequired)
                        }
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                          checked
                            ? "border-red-500 bg-red-50/70 font-semibold text-stone-900"
                            : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`flex h-4 w-4 items-center justify-center border ${
                              info.isRequired ? "rounded-full" : "rounded-md"
                            } ${
                              checked
                                ? "border-red-500 bg-red-600"
                                : "border-stone-300"
                            }`}
                          >
                            {checked && (
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            )}
                          </span>
                          {opt.name}
                        </span>
                        <span className="text-xs font-medium text-stone-500">
                          {opt.additional_price > 0
                            ? `+${formatRupiah(opt.additional_price)}`
                            : "Gratis"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Catatan */}
          <div>
            <label className="mb-1.5 block text-sm font-bold text-stone-900">
              Catatan Khusus{" "}
              <span className="font-normal text-stone-400">(Opsional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Jangan pakai daun bawang, sambal dipisah..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-900 outline-none placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
            />
          </div>
        </div>

        {/* Footer aksi */}
        <div className="flex items-center gap-3 border-t border-stone-100 bg-white px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="inline-flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="text-stone-600 hover:text-stone-900"
              aria-label="Kurangi"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-5 text-center text-sm font-bold text-stone-900">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="text-red-600 hover:text-red-700"
              aria-label="Tambah"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddToCart(selectedVariants, notes, qty)}
            className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            {disabled
              ? !store.is_open
                ? "Toko Tutup"
                : "Menu Habis"
              : `Tambah • ${formatRupiah(totalPrice)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
