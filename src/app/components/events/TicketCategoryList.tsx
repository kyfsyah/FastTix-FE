"use client";

import React, { useState } from "react";

export interface TicketCategory {
  id: number;
  name: string;
  price: number;
  description: string;
  available: boolean;
  maxPerOrder?: number;
}

interface TicketCategoryListProps {
  categories?: TicketCategory[];
  basePrice?: number;
  eventName?: string;
  onCheckout?: (selectedTickets: { [key: number]: number }, totalPrice: number) => void;
}

export default function TicketCategoryList({
  categories,
  basePrice = 35000,
  eventName = "Event",
  onCheckout,
}: TicketCategoryListProps) {
  // Default sample ticket categories if none passed from backend
  const defaultCategories: TicketCategory[] = [
    {
      id: 1,
      name: "Early Bird - Festival Pass",
      price: basePrice,
      description: "Akses reguler panggung utama, kuota terbatas untuk pembeli tercepat.",
      available: true,
      maxPerOrder: 4,
    },
    {
      id: 2,
      name: "Presale 1 - Regular Entry",
      price: Math.round(basePrice * 1.4),
      description: "Akses masuk panggung utama, wristband official, & free exclusive sticker pack.",
      available: true,
      maxPerOrder: 5,
    },
    {
      id: 3,
      name: "VIP Lounge Pass",
      price: Math.round(basePrice * 2.5),
      description: "Area depan panggung (VIP front row), antrean khusus fast-track, & merchandise pack.",
      available: true,
      maxPerOrder: 4,
    },
  ];

  const ticketList = categories && categories.length > 0 ? categories : defaultCategories;

  const [quantities, setQuantities] = useState<{ [key: number]: number }>({
    [ticketList[0]?.id || 1]: 1,
  });

  const handleQuantityChange = (id: number, delta: number, max = 5) => {
    setQuantities((prev) => {
      const current = prev[id] || 0;
      const updated = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [id]: updated };
    });
  };

  const totalTickets = Object.values(quantities).reduce((a, b) => a + b, 0);
  const totalPrice = ticketList.reduce((sum, ticket) => {
    const qty = quantities[ticket.id] || 0;
    return sum + ticket.price * qty;
  }, 0);

  const formatRupiah = (num: number) => {
    return "Rp" + num.toLocaleString("id-ID");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900">Pilihan Kategori Tiket</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih tiket untuk <span className="font-semibold text-slate-700">{eventName}</span>
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-[#1D63E8] border border-blue-100">
          Resmi & Terverifikasi
        </span>
      </div>

      {/* Ticket List Cards */}
      <div className="space-y-3.5">
        {ticketList.map((ticket) => {
          const qty = quantities[ticket.id] || 0;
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
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{ticket.name}</h4>
                    {ticket.available ? (
                      <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                        Tersedia
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-100">
                        Habis
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {ticket.description}
                  </p>
                  <p className="text-sm font-extrabold text-[#1D63E8] mt-2">
                    {formatRupiah(ticket.price)}
                  </p>
                </div>

                {/* Counter Selector */}
                <div className="flex items-center self-end sm:self-center gap-2.5 shrink-0 bg-slate-50 border border-slate-200 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(ticket.id, -1, ticket.maxPerOrder)}
                    disabled={qty === 0 || !ticket.available}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
                    aria-label="Decrease quantity"
                  >
                    -
                  </button>
                  <span className="w-7 text-center font-bold text-sm text-slate-900">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(ticket.id, 1, ticket.maxPerOrder)}
                    disabled={!ticket.available || qty >= (ticket.maxPerOrder || 5)}
                    className="w-8 h-8 rounded-lg bg-[#1D63E8] text-white flex items-center justify-center font-bold text-sm hover:bg-[#1650c4] disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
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

      {/* Summary Footer */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <span className="text-xs text-slate-500 block">Total Pembayaran ({totalTickets} Tiket)</span>
          <span className="text-xl font-black text-slate-900 tracking-tight">
            {formatRupiah(totalPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={totalTickets === 0}
          onClick={() => {
            if (onCheckout) {
              onCheckout(quantities, totalPrice);
            } else {
              alert(`Pesanan berhasil diproses untuk ${totalTickets} tiket dengan total ${formatRupiah(totalPrice)}!`);
            }
          }}
          className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#1D63E8] hover:bg-[#1650c4] text-white font-bold text-sm shadow-md hover:shadow-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Lanjut ke Pembayaran
        </button>
      </div>
    </div>
  );
}
