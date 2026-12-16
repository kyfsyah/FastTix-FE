"use client";

import React, { useState } from "react";

export interface TicketCategory {
  id: number;
  name: string;
  price: number;
  description: string;
  available: boolean;
  quota?: number;
  sold?: number;
  remainingQuota?: number;
  venueAreaName?: string;
  venueAreaType?: string;
  maxPerOrder?: number;
}

interface TicketCategoryListProps {
  categories: TicketCategory[];
  loading?: boolean;
  salesOpen?: boolean;
  eventName?: string;
  isAuthenticated?: boolean;
  initialQuantities?: { [key: number]: number };
  onRequireLogin?: (selectedTickets: { [key: number]: number }) => void;
  onCheckout?: (
    selectedTickets: { [key: number]: number },
    totalPrice: number
  ) => void;
}

export default function TicketCategoryList({
  categories,
  loading = false,
  salesOpen = true,
  eventName = "Event",
  isAuthenticated = false,
  initialQuantities,
  onRequireLogin,
  onCheckout,
}: TicketCategoryListProps) {
  const [quantities, setQuantities] = useState<{ [key: number]: number }>(
    () => initialQuantities || {}
  );

  const handleQuantityChange = (id: number, delta: number, max = 5) => {
    setQuantities((prev) => {
      const current = prev[id] || 0;
      const updated = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [id]: updated };
    });
  };

  const totalTickets = Object.values(quantities).reduce((a, b) => a + b, 0);
  const totalPrice = categories.reduce((sum, ticket) => {
    const qty = quantities[ticket.id] || 0;
    return sum + ticket.price * qty;
  }, 0);

  const formatRupiah = (num: number) => {
    return "Rp" + num.toLocaleString("id-ID");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Pilihan Kategori Tiket
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih tiket untuk{" "}
            <span className="font-semibold text-slate-700">{eventName}</span>
          </p>
        </div>
        {salesOpen ? (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#1D63E8] border border-blue-100">
            Resmi &amp; Terverifikasi
          </span>
        ) : (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            Penjualan Ditutup
          </span>
        )}
      </div>

      {/* Ticket List Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
          <p className="text-sm font-medium text-slate-500">
            Tiket CAT 1, CAT 2, atau CAT 3 belum tersedia untuk acara ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {categories.map((ticket) => {
            const qty = quantities[ticket.id] || 0;
            const remaining =
              ticket.remainingQuota !== undefined
                ? ticket.remainingQuota
                : ticket.available
                  ? 5
                  : 0;
            const maxAllowed = Math.max(
              0,
              Math.min(ticket.maxPerOrder || 5, remaining)
            );
            const canSelect = salesOpen && ticket.available && remaining > 0;

            return (
              <div
                key={ticket.id}
                className={`p-4 rounded-xl border transition-all ${
                  qty > 0
                    ? "border-[#1D63E8] bg-blue-50/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {ticket.name}
                      </h4>
                      {(ticket.venueAreaName || ticket.venueAreaType) && (
                        <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 capitalize">
                          {ticket.venueAreaName && ticket.venueAreaType
                            ? `${ticket.venueAreaName} · ${ticket.venueAreaType}`
                            : ticket.venueAreaName || ticket.venueAreaType}
                        </span>
                      )}
                      {!salesOpen ? (
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          Belum Dibuka
                        </span>
                      ) : canSelect ? (
                        <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                          Tersedia ({remaining} tersisa)
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-100">
                          Habis
                        </span>
                      )}
                    </div>
                    {ticket.description && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {ticket.description}
                      </p>
                    )}
                    <p className="text-sm font-extrabold text-[#1D63E8] mt-2">
                      {formatRupiah(ticket.price)}
                    </p>
                  </div>

                  {/* Counter Selector */}
                  <div className="flex items-center self-end sm:self-center gap-2.5 shrink-0 bg-slate-50 border border-slate-200 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() =>
                        handleQuantityChange(ticket.id, -1, maxAllowed)
                      }
                      disabled={qty === 0 || !canSelect}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      -
                    </button>
                    <span className="w-7 text-center font-bold text-sm text-slate-900">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleQuantityChange(ticket.id, 1, maxAllowed)
                      }
                      disabled={!canSelect || qty >= maxAllowed}
                      className="w-8 h-8 rounded-lg bg-[#1D63E8] text-white flex items-center justify-center font-bold text-sm hover:bg-[#1650c4] disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Auth Notice + Summary Footer */}
      {categories.length > 0 && (
        <div className="mt-6 pt-4 border-t border-slate-100 space-y-3">
          {salesOpen && !isAuthenticated && (
            <div className="rounded-xl bg-[#EEF4FF] border border-blue-200/80 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#152D9C]">
              <svg
                className="w-4 h-4 text-[#1D63E8] shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>
                Belum login? Kamu perlu masuk atau daftar akun terlebih dahulu
                sebelum melanjutkan ke pembayaran.
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500 block">
                Total Pembayaran ({totalTickets} Tiket)
              </span>
              <span className="text-xl font-black text-slate-900 tracking-tight">
                {formatRupiah(totalPrice)}
              </span>
            </div>

            <button
              type="button"
              disabled={!salesOpen || (isAuthenticated && totalTickets === 0)}
              onClick={() => {
                if (!isAuthenticated) {
                  if (onRequireLogin) {
                    onRequireLogin(quantities);
                  }
                  return;
                }
                if (onCheckout) {
                  onCheckout(quantities, totalPrice);
                }
              }}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#1D63E8] hover:bg-[#1650c4] text-white font-bold text-sm shadow-md hover:shadow-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {!salesOpen
                ? "Penjualan Belum Dibuka"
                : !isAuthenticated
                  ? "Login untuk Beli Sekarang"
                  : "Beli Sekarang"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
