"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SelectedVariant } from "@/lib/supabase";

export interface CartItem {
  cartKey: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  selectedVariants: SelectedVariant[];
  notes: string;
}

interface AddItemPayload {
  storeSlug: string;
  productId: string;
  productName: string;
  imageUrl?: string | null;
  basePrice: number;
  selectedVariants?: SelectedVariant[];
  notes?: string;
  quantity?: number;
}

interface CartState {
  storeSlug: string | null;
  items: CartItem[];
  addItem: (payload: AddItemPayload) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getSubtotal: () => number;
}

function buildCartKey(
  productId: string,
  variants: SelectedVariant[],
  notes: string
): string {
  const variantSig = [...variants]
    .sort((a, b) => `${a.group}:${a.name}`.localeCompare(`${b.group}:${b.name}`))
    .map((v) => `${v.group}=${v.name}`)
    .join("|");
  return `${productId}__${variantSig}__${notes.trim().toLowerCase()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      storeSlug: null,
      items: [],

      addItem: ({
        storeSlug,
        productId,
        productName,
        imageUrl = null,
        basePrice,
        selectedVariants = [],
        notes = "",
        quantity = 1,
      }) => {
        const cleanNotes = notes.trim();
        const variantExtra = selectedVariants.reduce((sum, v) => sum + v.price, 0);
        const unitPrice = basePrice + variantExtra;
        const cartKey = buildCartKey(productId, selectedVariants, cleanNotes);

        set((state) => {
          const currentItems = state.storeSlug === storeSlug ? state.items : [];
          const existingIndex = currentItems.findIndex((i) => i.cartKey === cartKey);

          if (existingIndex > -1) {
            const updated = [...currentItems];
            updated[existingIndex] = {
              ...updated[existingIndex],
              quantity: updated[existingIndex].quantity + quantity,
            };
            return { storeSlug, items: updated };
          }

          return {
            storeSlug,
            items: [
              ...currentItems,
              {
                cartKey,
                productId,
                productName,
                imageUrl,
                basePrice,
                unitPrice,
                quantity,
                selectedVariants,
                notes: cleanNotes,
              },
            ],
          };
        });
      },

      updateQuantity: (cartKey, delta) => {
        set((state) => ({
          items: state.items
            .map((item) =>
              item.cartKey === cartKey
                ? { ...item, quantity: item.quantity + delta }
                : item
            )
            .filter((item) => item.quantity > 0),
        }));
      },

      removeItem: (cartKey) => {
        set((state) => ({
          items: state.items.filter((item) => item.cartKey !== cartKey),
        }));
      },

      clearCart: () => set({ items: [], storeSlug: null }),

      getTotalItems: () =>
        get().items.reduce((total, item) => total + item.quantity, 0),

      getSubtotal: () =>
        get().items.reduce(
          (total, item) => total + item.unitPrice * item.quantity,
          0
        ),
    }),
    {
      name: "umkm-kuliner-cart",
    }
  )
);
