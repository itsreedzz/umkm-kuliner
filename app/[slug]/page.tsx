import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  supabase,
  type Store,
  type Category,
  type Product,
} from "@/lib/supabase";
import StorefrontClient from "@/components/storefront/StorefrontClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function StoreContent({ params }: PageProps) {
  const { slug } = await params;

  const { data: store, error: storeError } = await supabase
    .from("stores")
    .select("*")
    .eq("slug", slug)
    .single();

  if (storeError || !store) {
    notFound();
  }

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("store_id", store.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("store_id", store.id)
      .order("is_best_seller", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  return (
    <StorefrontClient
      store={store as Store}
      categories={(categories as Category[]) ?? []}
      products={(products as Product[]) ?? []}
    />
  );
}

export default function StorePage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
        </div>
      }
    >
      <StoreContent params={params} />
    </Suspense>
  );
}
