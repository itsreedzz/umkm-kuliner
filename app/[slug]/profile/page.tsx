"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  ChevronRight,
  ClipboardList,
  Loader2,
  LogIn,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import CustomerBottomNav from "@/components/storefront/CustomerBottomNav";

function ProfileContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();
      if (!active) return;
      setUser(currentUser ?? null);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/${slug}/profile`,
      },
    });
    setAuthBusy(false);
  };

  const handleLogout = async () => {
    setAuthBusy(true);
    await supabase.auth.signOut();
    setUser(null);
    setAuthBusy(false);
  };

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Pelanggan";

  return (
    <div className="min-h-screen bg-stone-100">
      <div className="mx-auto min-h-screen max-w-[430px] bg-stone-50 pb-24 shadow-sm">
        {/* Header */}
        <header className="bg-gradient-to-br from-red-600 to-red-700 px-4 pt-6 pb-8 text-white">
          <h1 className="text-lg font-bold">Profile Saya</h1>
          <p className="text-xs text-red-100">
            Kelola akun &amp; lihat riwayat pesananmu
          </p>
        </header>

        <main className="-mt-4 space-y-3 px-4">
          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-stone-200 bg-white p-10 shadow-xs">
              <Loader2 className="h-6 w-6 animate-spin text-red-600" />
            </div>
          ) : user ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <UserIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-stone-900">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-stone-500">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleLogout()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 text-center shadow-xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                <UserIcon className="h-7 w-7" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-stone-900">
                Belum Masuk Akun
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Masuk dengan Google supaya riwayat pesananmu tersimpan di semua
                perangkat.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleLogin()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {authBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                Masuk dengan Google
              </button>
            </div>
          )}

          {/* Shortcut Riwayat Pesanan */}
          <Link
            href={`/${slug}/order`}
            className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-red-200"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-stone-900">
                  Riwayat Pesanan Saya
                </p>
                <p className="text-xs text-stone-500">
                  Cek status, QRIS, &amp; lacak kurir
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-stone-400" />
          </Link>
        </main>

        <CustomerBottomNav slug={slug} active="profile" />
      </div>
    </div>
  );
}

export default function CustomerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-red-600" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
