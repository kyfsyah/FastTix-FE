"use client";

import React, { useState } from "react";
import Link from "next/link";
import { User } from "@/lib/auth";
import { calculateOrderAdminFee, Order, orderService } from "@/lib/order";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";
import { TicketCategory } from "./TicketCategoryList";

interface SelectedTicketItem {
  ticket: TicketCategory;
  quantity: number;
}

interface CheckoutModalProps {
  eventName: string;
  user: User | null;
  selectedItems: SelectedTicketItem[];
  onClose: () => void;
  onOrderCreated: (order: Order) => Promise<void> | void;
}

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function formatExpiry(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CheckoutModal({
  eventName,
  user,
  selectedItems,
  onClose,
  onOrderCreated,
}: CheckoutModalProps) {
  const [namaPemesan, setNamaPemesan] = useState(user?.nama || "");
  const [emailPemesan, setEmailPemesan] = useState(user?.email || "");
  const [noHp, setNoHp] = useState(user?.no_hp || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const subtotal = selectedItems.reduce(
    (sum, item) => sum + item.ticket.price * item.quantity,
    0
  );
  const adminFee = calculateOrderAdminFee(subtotal);
  const totalHarga = subtotal + adminFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = namaPemesan.trim();
    const cleanEmail = emailPemesan.trim();
    const cleanPhone = noHp.trim();

    if (!cleanName) {
      setError("Nama pemesan wajib diisi.");
      return;
    }
    if (!cleanEmail) {
      setError("Email pemesan wajib diisi.");
      return;
    }
    if (!cleanPhone) {
      setError("Nomor HP pemesan wajib diisi.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await orderService.create({
        nama_pemesan: cleanName,
        email_pemesan: cleanEmail,
        no_hp: cleanPhone,
        items: selectedItems.map((item) => ({
          event_ticket_id: item.ticket.id,
          quantity: item.quantity,
        })),
      });

      if (res.data) {
        setCreatedOrder(res.data);
        await onOrderCreated(res.data);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat membuat pesanan."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden my-8 border border-slate-100">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {createdOrder
                ? "Mengalihkan ke Pembayaran..."
                : "Konfirmasi Pembelian"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
              {eventName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-xl leading-none cursor-pointer"
            aria-label="Tutup modal"
          >
            ×
          </button>
        </div>

        {createdOrder ? (
          <div className="p-6 space-y-5 text-sm">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">
                  Kode Pesanan
                </p>
                <p className="text-base font-extrabold text-emerald-900 font-mono mt-0.5">
                  {createdOrder.kode_order}
                </p>
                <p className="text-xs text-emerald-700 mt-1">
                  Status:{" "}
                  <span className="font-bold uppercase">
                    {createdOrder.status}
                  </span>{" "}
                  · Berlaku hingga {formatExpiry(createdOrder.expired_at)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 divide-y divide-slate-100">
              <div className="p-4 space-y-2">
                {(createdOrder.order_items || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-700 font-medium">
                      {formatCustomerTicketLabel(item.nama_tiket)} × {item.quantity}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="p-4 bg-slate-50/70 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{formatRupiah(createdOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Biaya Layanan (5%)</span>
                  <span>{formatRupiah(createdOrder.admin_fee)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-200/70">
                  <span>Total Pembayaran</span>
                  <span className="text-[#1D63E8]">
                    {formatRupiah(createdOrder.total_harga)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
              >
                Tutup
              </button>
              <Link
                href={`/orders/${createdOrder.id}/pay`}
                className="px-5 py-2 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold shadow-xs transition"
              >
                Lanjut ke Pembayaran
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-sm">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            {/* Order Items Summary */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                Ringkasan Tiket
              </p>
              {selectedItems.map(({ ticket, quantity }) => (
                <div
                  key={ticket.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-700">
                    <span className="font-semibold">
                      {formatCustomerTicketLabel(ticket.name)}
                    </span>{" "}
                    × {quantity}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatRupiah(ticket.price * quantity)}
                  </span>
                </div>
              ))}
              <div className="border-t border-slate-200 pt-2.5 mt-2.5 space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Biaya Admin (5%)</span>
                  <span>{formatRupiah(adminFee)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1">
                  <span>Total Pembayaran</span>
                  <span className="text-[#1D63E8]">
                    {formatRupiah(totalHarga)}
                  </span>
                </div>
              </div>
            </div>

            {/* Buyer Info */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Pemesan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={namaPemesan}
                  onChange={(e) => setNamaPemesan(e.target.value)}
                  placeholder="Nama lengkap sesuai identitas"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1D63E8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={emailPemesan}
                    onChange={(e) => setEmailPemesan(e.target.value)}
                    placeholder="email@contoh.com"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor HP / WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={noHp}
                    onChange={(e) => setNoHp(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? "Memproses Pesanan..."
                  : "Buat Pesanan & Lanjut Bayar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
