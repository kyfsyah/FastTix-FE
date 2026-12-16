"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/common/Navbar";
import Footer from "@/app/components/common/Footer";
import { authService } from "@/lib/auth";
import {
  Order,
  OrderApiError,
  orderService,
  PayOrderData,
} from "@/lib/order";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";

interface SnapCallbacks {
  onSuccess?: (result: unknown) => void;
  onPending?: (result: unknown) => void;
  onError?: (result: unknown) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (snapToken: string, callbacks?: SnapCallbacks) => void;
      embed?: (
        snapToken: string,
        options: SnapCallbacks & { embedId: string }
      ) => void;
    };
  }
}

const SNAP_CONTAINER_ID = "fasttix-midtrans-snap-container";

interface OrderPaymentPageProps {
  orderId: number;
}

const MIDTRANS_CLIENT_KEY =
  process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim() || "";
const MIDTRANS_SNAP_JS_URL =
  process.env.NEXT_PUBLIC_MIDTRANS_ENVIRONMENT === "production"
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return "00:00";
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
}

function loadSnapScript(clientKey: string): Promise<boolean> {
  if (!clientKey || typeof window === "undefined") {
    return Promise.resolve(false);
  }
  if (window.snap) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-fasttix-midtrans-snap="true"]'
    );
    if (existing) {
      if (window.snap) {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(window.snap)), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = MIDTRANS_SNAP_JS_URL;
    script.async = true;
    script.setAttribute("data-client-key", clientKey);
    script.setAttribute("data-fasttix-midtrans-snap", "true");
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function OrderPaymentPage({ orderId }: OrderPaymentPageProps) {
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [initiatingPay, setInitiatingPay] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [verifyingPaid, setVerifyingPaid] = useState(false);
  const [payData, setPayData] = useState<PayOrderData | null>(null);
  const [snapLoaded, setSnapLoaded] = useState(false);
  const [embedFailed, setEmbedFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const autoStartedRef = useRef(false);
  const redirectingRef = useRef(false);
  const embeddedTokenRef = useRef<string | null>(null);
  const syncPromiseRef = useRef<Promise<Order | null> | null>(null);

  const redirectToTickets = useCallback(() => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    router.replace(`/orders/${orderId}/tickets`);
  }, [orderId, router]);

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!authService.isAuthenticated()) {
        router.replace(
          `/login?redirect=${encodeURIComponent(
            `/orders/${orderId}/pay`
          )}&reason=auth_required`
        );
        return null;
      }

      try {
        const fetched = await orderService.getMyOrderById(orderId);
        setOrder(fetched);
        setError(null);
        if (fetched.status === "paid") {
          redirectToTickets();
        }
        return fetched;
      } catch (err) {
        if (err instanceof OrderApiError && err.status === 401) {
          authService.clearSession();
          router.replace(
            `/login?redirect=${encodeURIComponent(`/orders/${orderId}/pay`)}`
          );
          return null;
        }
        if (!silent) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat data pesanan."
          );
        }
        return null;
      } finally {
        setLoadingOrder(false);
      }
    },
    [orderId, redirectToTickets, router]
  );

  const syncAndRefreshOrder = useCallback(
    async (silent = true): Promise<Order | null> => {
      if (redirectingRef.current) return null;
      if (syncPromiseRef.current) {
        return syncPromiseRef.current;
      }

      const task = (async () => {
        let syncErrMessage: string | null = null;
        try {
          const syncRes = await orderService.syncPayment(orderId);
          if (syncRes.data?.order_status === "paid") {
            setError(null);
            const refreshed = await fetchOrder(true);
            if (!redirectingRef.current) {
              redirectToTickets();
            }
            return refreshed;
          }
        } catch (err) {
          if (err instanceof OrderApiError && err.status === 401) {
            authService.clearSession();
            router.replace(
              `/login?redirect=${encodeURIComponent(`/orders/${orderId}/pay`)}`
            );
            return null;
          }
          syncErrMessage =
            err instanceof Error
              ? err.message
              : "Gagal memeriksa status pembayaran ke Midtrans.";
        }

        const latest = await fetchOrder(silent);
        if (latest && latest.status === "pending" && !silent) {
          if (syncErrMessage) {
            setError(syncErrMessage);
          } else {
            setNotice(
              "Pembayaran di Midtrans masih berstatus pending. Selesaikan pembayaran lalu klik Cek Status beberapa detik lagi."
            );
          }
        }
        return latest;
      })().finally(() => {
        syncPromiseRef.current = null;
      });

      syncPromiseRef.current = task;
      return task;
    },
    [fetchOrder, orderId, redirectToTickets, router]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await fetchOrder(false);
    })();
    return () => {
      active = false;
    };
  }, [fetchOrder]);

  useEffect(() => {
    if (!MIDTRANS_CLIENT_KEY) return;
    let active = true;
    loadSnapScript(MIDTRANS_CLIENT_KEY).then((ok) => {
      if (active) setSnapLoaded(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  // Countdown tick while order is pending
  useEffect(() => {
    if (!order || order.status !== "pending" || !order.expired_at) {
      return;
    }
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [order]);

  const buildSnapCallbacks = useCallback(
    (): SnapCallbacks => ({
      onSuccess: () => {
        setVerifyingPaid(true);
        setNotice(
          "Pembayaran berhasil dikirim! Memverifikasi status & menerbitkan QR e-ticket..."
        );
        syncAndRefreshOrder(true);
      },
      onPending: () => {
        setNotice(
          "Instruksi pembayaran sudah dibuat. Selesaikan pembayaran lalu status akan terbarui otomatis."
        );
        syncAndRefreshOrder(true);
      },
      onError: () => {
        setError(
          "Terjadi kendala saat memproses pembayaran di Midtrans. Anda dapat mencoba kembali."
        );
      },
      onClose: () => {
        setNotice(
          "Sesi Midtrans ditutup. Jika Anda sudah menyelesaikan pembayaran, klik Cek Status Pembayaran."
        );
        syncAndRefreshOrder(true);
      },
    }),
    [syncAndRefreshOrder]
  );

  const openSnapPopup = useCallback(
    (token: string) => {
      if (!window.snap || !token) return false;
      window.snap.pay(token, buildSnapCallbacks());
      return true;
    },
    [buildSnapCallbacks]
  );

  const handleCreateOrResumePayment = useCallback(
    async (launchPopupIfEmbedUnavailable = false) => {
      setError(null);
      setNotice(null);

      try {
        setInitiatingPay(true);
        const res = await orderService.payOrder(orderId);
        setPayData(res.data);

        if (MIDTRANS_CLIENT_KEY) {
          const ready =
            snapLoaded || (await loadSnapScript(MIDTRANS_CLIENT_KEY));
          if (ready) {
            setSnapLoaded(true);
            if (
              launchPopupIfEmbedUnavailable &&
              (!window.snap?.embed || embedFailed)
            ) {
              openSnapPopup(res.data.snap_token);
            }
          }
        }
      } catch (err) {
        if (err instanceof OrderApiError && err.status === 409) {
          const latest = await fetchOrder(true);
          if (latest && latest.status === "paid") {
            return;
          }
        }
        setError(
          err instanceof Error
            ? err.message
            : "Gagal menyiapkan transaksi pembayaran Midtrans."
        );
      } finally {
        setInitiatingPay(false);
      }
    },
    [embedFailed, fetchOrder, openSnapPopup, orderId, snapLoaded]
  );

  // Auto-initiate Midtrans Snap transaction cleanly once pending order loads
  useEffect(() => {
    if (
      autoStartedRef.current ||
      loadingOrder ||
      !order ||
      order.status !== "pending" ||
      payData
    ) {
      return;
    }

    const expiresMs = order.expired_at
      ? new Date(order.expired_at).getTime()
      : 0;
    if (expiresMs - Date.now() < 60_000) {
      return;
    }

    autoStartedRef.current = true;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        handleCreateOrResumePayment(false);
      }
    });
    return () => {
      active = false;
    };
  }, [handleCreateOrResumePayment, loadingOrder, order, payData]);

  // Mount Midtrans Snap Embedded UI inside the page container when ready
  const currentExpiresMs =
    order?.expired_at && !Number.isNaN(new Date(order.expired_at).getTime())
      ? new Date(order.expired_at).getTime()
      : 0;
  const canEmbedSnap = Boolean(
    MIDTRANS_CLIENT_KEY &&
      snapLoaded &&
      !embedFailed &&
      payData?.snap_token &&
      order?.status === "pending" &&
      currentExpiresMs - nowMs >= 60_000
  );

  useEffect(() => {
    if (!canEmbedSnap || !payData?.snap_token) {
      return;
    }
    if (embeddedTokenRef.current === payData.snap_token) {
      return;
    }

    const embedFn = window.snap?.embed;
    const container = document.getElementById(SNAP_CONTAINER_ID);
    if (!embedFn) {
      Promise.resolve().then(() => setEmbedFailed(true));
      return;
    }
    if (!container) {
      return;
    }

    container.innerHTML = "";
    embeddedTokenRef.current = payData.snap_token;

    try {
      embedFn(payData.snap_token, {
        embedId: SNAP_CONTAINER_ID,
        ...buildSnapCallbacks(),
      });
    } catch {
      embeddedTokenRef.current = null;
      Promise.resolve().then(() => setEmbedFailed(true));
    }
  }, [buildSnapCallbacks, canEmbedSnap, payData?.snap_token]);

  // Poll order status automatically while waiting for webhook settlement
  useEffect(() => {
    if (!order || order.status !== "pending") {
      return;
    }
    if (!payData && !verifyingPaid) {
      return;
    }

    const intervalMs = verifyingPaid ? 2000 : 5000;
    const interval = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        syncAndRefreshOrder(true);
      }
    }, intervalMs);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        syncAndRefreshOrder(true);
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [order, payData, syncAndRefreshOrder, verifyingPaid]);

  const handleManualCheckStatus = async () => {
    setError(null);
    setNotice(null);
    setCheckingStatus(true);
    await syncAndRefreshOrder(false);
    setCheckingStatus(false);
  };

  const expiresMs =
    order?.expired_at && !Number.isNaN(new Date(order.expired_at).getTime())
      ? new Date(order.expired_at).getTime()
      : 0;
  const remainingMs = order?.status === "pending" ? Math.max(0, expiresMs - nowMs) : 0;
  const isLocallyExpired =
    order?.status === "pending" && Boolean(order.expired_at) && remainingMs <= 0;
  const isBelowOneMinute =
    order?.status === "pending" &&
    Boolean(order.expired_at) &&
    remainingMs > 0 &&
    remainingMs < 60_000;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between text-slate-900">
      <Navbar />

      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-6">
          <Link href="/" className="hover:text-[#1D63E8] transition">
            Home
          </Link>
          <span>/</span>
          <Link href="/transactions" className="hover:text-[#1D63E8] transition">
            Transactions
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-700">Pembayaran</span>
        </div>

        {loadingOrder ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="h-6 w-56 bg-slate-100 rounded animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
            <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
          </div>
        ) : !order ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">
              Pesanan Tidak Dapat Dimuat
            </h1>
            <p className="text-sm text-slate-500">
              {error || "Pesanan tidak ditemukan atau tidak tersedia."}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link
                href="/transactions"
                className="px-5 py-2.5 rounded-xl bg-[#1D63E8] text-white text-xs font-bold hover:bg-[#152D9C] transition"
              >
                Lihat Riwayat Transaksi
              </Link>
            </div>
          </div>
        ) : order.status === "paid" ? (
          <div className="bg-white rounded-2xl border border-emerald-200 p-8 text-center space-y-4 shadow-xs">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <svg
                className="w-7 h-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Pembayaran Berhasil!
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Tiket Anda sedang diterbitkan. Mengalihkan ke halaman E-Ticket &amp;
              QR Check-In...
            </p>
            <Link
              href={`/orders/${order.id}/tickets`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-bold transition shadow-sm"
            >
              Lihat QR Tiket Check-In Sekarang
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Status Header Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Pembayaran Tiket FastTix
                  </span>
                  <h1 className="text-xl font-extrabold text-slate-900 mt-1">
                    {order.event?.nama_konser || "Pesanan Tiket"}
                  </h1>
                  <p className="text-xs text-slate-500 font-mono mt-1">
                    Kode Order:{" "}
                    <span className="font-bold text-slate-700">
                      {order.kode_order}
                    </span>
                  </p>
                </div>

                {order.status === "pending" && !isLocallyExpired ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-center shrink-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-amber-700">
                      Batas Waktu Bayar
                    </span>
                    <span className="block text-xl font-black font-mono text-amber-900">
                      {formatCountdown(remainingMs)}
                    </span>
                    <span className="block text-[10px] text-amber-700">
                      s.d. {formatDateTime(order.expired_at)}
                    </span>
                  </div>
                ) : (
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200 self-start">
                    {order.status === "cancelled"
                      ? "Dibatalkan"
                      : "Kedaluwarsa"}
                  </span>
                )}
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {notice && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-[#EEF4FF] px-4 py-3 text-xs text-[#152D9C]">
                  {notice}
                </div>
              )}

              {verifyingPaid && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2.5">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin shrink-0" />
                  <span>
                    Menunggu sinkronisasi Midtrans untuk menerbitkan QR Check-In
                    Anda...
                  </span>
                </div>
              )}
            </div>

            {/* Order Items & Price Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">
                  Ringkasan Pembayaran
                </h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <div>
                    <span className="text-slate-400 block">Nama Pemesan</span>
                    <span className="font-semibold text-slate-800">
                      {order.nama_pemesan}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Email</span>
                    <span className="font-semibold text-slate-800 break-all">
                      {order.email_pemesan}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Nomor HP</span>
                    <span className="font-semibold text-slate-800">
                      {order.no_hp}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 border-b border-slate-100 pb-4">
                  {(order.order_items || []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs gap-3"
                    >
                      <span className="text-slate-700 font-semibold">
                        {formatCustomerTicketLabel(item.nama_tiket)} ×{" "}
                        {item.quantity}
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal Tiket</span>
                    <span>{formatRupiah(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Biaya Layanan (5%)</span>
                    <span>{formatRupiah(order.admin_fee)}</span>
                  </div>
                  <div className="flex justify-between items-center text-base font-black text-slate-900 pt-2 border-t border-slate-100">
                    <span>Total Tagihan</span>
                    <span className="text-[#1D63E8]">
                      {formatRupiah(order.total_harga)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Action Box */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
              {order.status !== "pending" || isLocallyExpired ? (
                <div className="space-y-3 text-center py-2">
                  <p className="text-sm font-semibold text-slate-700">
                    {order.status === "cancelled"
                      ? "Pesanan ini telah dibatalkan."
                      : "Waktu pembayaran untuk pesanan ini telah habis."}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {order.event?.id && (
                      <Link
                        href={`/events/${order.event.id}`}
                        className="px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold transition"
                      >
                        Pesan Tiket Lagi
                      </Link>
                    )}
                    <Link
                      href="/transactions"
                      className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
                    >
                      Kembali ke Transaksi
                    </Link>
                  </div>
                </div>
              ) : isBelowOneMinute ? (
                <div className="space-y-3 text-center py-2">
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Sisa waktu pembayaran kurang dari 1 menit sehingga sesi
                    pembayaran baru tidak dapat dibuat. Jika Anda sudah
                    membayar, klik tombol cek status di bawah.
                  </p>
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={handleManualCheckStatus}
                    className="px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    {checkingStatus
                      ? "Memeriksa Status..."
                      : "Cek Status Pembayaran"}
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Metode Pembayaran Midtrans Snap
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Pilih metode pembayaran (QRIS, Virtual Account, E-Wallet,
                      atau Kartu) melalui Midtrans. Setelah terkonfirmasi, Anda
                      otomatis diarahkan ke halaman QR Check-In.
                    </p>
                  </div>

                  {!MIDTRANS_CLIENT_KEY && (
                    <div className="rounded-xl border border-blue-100 bg-[#EEF4FF]/70 px-4 py-3 text-[11.5px] text-[#152D9C]">
                      Untuk menampilkan panel pembayaran Midtrans tertanam
                      langsung di halaman ini, tambahkan{" "}
                      <code className="font-mono font-bold">
                        NEXT_PUBLIC_MIDTRANS_CLIENT_KEY
                      </code>{" "}
                      pada <code className="font-mono">.env</code> frontend.
                      Saat ini Anda dapat langsung membayar via tombol Midtrans
                      di bawah.
                    </div>
                  )}

                  {canEmbedSnap && (
                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          Midtrans Snap Checkout
                        </span>
                        {payData?.midtrans_order_id && (
                          <span className="font-mono">
                            {payData.midtrans_order_id}
                          </span>
                        )}
                      </div>
                      <div
                        id={SNAP_CONTAINER_ID}
                        className="w-full min-h-[420px] bg-white [&>iframe]:w-full"
                      />
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                    {MIDTRANS_CLIENT_KEY &&
                      snapLoaded &&
                      !canEmbedSnap &&
                      payData?.snap_token && (
                        <button
                          type="button"
                          onClick={() => openSnapPopup(payData.snap_token)}
                          className="px-6 py-3 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          Bayar via Popup Midtrans Snap
                        </button>
                      )}

                    {payData?.redirect_url ? (
                      <a
                        href={payData.redirect_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`px-6 py-3 rounded-xl text-xs font-bold text-center transition ${
                          canEmbedSnap || (MIDTRANS_CLIENT_KEY && snapLoaded)
                            ? "border border-[#1D63E8] text-[#1D63E8] hover:bg-blue-50"
                            : "bg-[#1D63E8] hover:bg-[#152D9C] text-white shadow-sm"
                        }`}
                      >
                        {canEmbedSnap
                          ? "Buka di Tab Midtrans"
                          : "Buka Halaman Pembayaran Midtrans"}
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={initiatingPay}
                        onClick={() => handleCreateOrResumePayment(true)}
                        className="px-6 py-3 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                      >
                        {initiatingPay
                          ? "Menyiapkan Midtrans..."
                          : "Bayar Sekarang dengan Midtrans"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={checkingStatus}
                      onClick={handleManualCheckStatus}
                      className="px-5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {checkingStatus
                        ? "Memeriksa..."
                        : "Saya Sudah Bayar · Cek Status"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
