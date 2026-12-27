"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ShoppingBag, User, UtensilsCrossed } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

interface CustomerBottomNavProps {
  slug: string;
  active: "menu" | "checkout" | "profile";
}

export default function CustomerBottomNav({
  slug,
  active,
}: CustomerBottomNavProps) {
  const items = useCartStore((state) => state.items);
  const storeSlug = useCartStore((state) => state.storeSlug);

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const totalItems =
    mounted && storeSlug === slug
      ? items.reduce((sum, i) => sum + i.quantity, 0)
      : 0;

  return (
    <nav className="fixed right-0 bottom-0 left-0 z-30 mx-auto grid max-w-[430px] grid-cols-3 border-t border-stone-200 bg-white py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(0,0,0,0.03)]">
      <Link
        href={`/${slug}`}
        className={`flex flex-col items-center gap-0.5 text-[11px] transition ${
          active === "menu"
            ? "font-bold text-red-600"
            : "font-medium text-stone-400 hover:text-stone-700"
        }`}
      >
        <UtensilsCrossed className="h-5 w-5" />
        Daftar Menu
      </Link>

      <Link
        href={`/${slug}/checkout`}
        className={`relative flex flex-col items-center gap-0.5 text-[11px] transition ${
          active === "checkout"
            ? "font-bold text-red-600"
            : "font-medium text-stone-400 hover:text-stone-700"
        }`}
      >
        <div className="relative">
          <ShoppingBag className="h-5 w-5" />
          {totalItems > 0 && (
            <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white ring-2 ring-white">
              {totalItems}
            </span>
          )}
        </div>
        Pesanan
      </Link>

      <Link
        href={`/${slug}/profile`}
        className={`flex flex-col items-center gap-0.5 text-[11px] transition ${
          active === "profile"
            ? "font-bold text-red-600"
            : "font-medium text-stone-400 hover:text-stone-700"
        }`}
      >
        <User className="h-5 w-5" />
        Profile
      </Link>
    </nav>
  );
}
