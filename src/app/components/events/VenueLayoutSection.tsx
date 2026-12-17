"use client";

import React, { useEffect, useState } from "react";

export interface VenueLayoutAreaItem {
  id: number | string;
  name: string;
  price: number;
  available: boolean;
  remainingQuota?: number;
  venueAreaName?: string;
  venueAreaType?: string;
}

interface VenueLayoutSectionProps {
  venueName?: string;
  layoutImageUrl?: string | null;
  areas: VenueLayoutAreaItem[];
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function VenueLayoutSection({
  venueName,
  layoutImageUrl,
  areas,
}: VenueLayoutSectionProps) {
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [brokenImageUrl, setBrokenImageUrl] = useState<string | null>(null);

  const normalizedUrl = layoutImageUrl?.trim() || "";
  const hasLayoutImage =
    normalizedUrl.length > 0 && brokenImageUrl !== normalizedUrl;

  useEffect(() => {
    if (!isZoomOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsZoomOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isZoomOpen]);

  const openZoom = () => {
    setZoomScale(1);
    setIsZoomOpen(true);
  };

  return (
    <>
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Denah Venue & Area Tiket
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {venueName
                ? `Lihat tata letak area ${venueName} sebelum menentukan jumlah tiket.`
                : "Lihat tata letak area venue sebelum menentukan jumlah tiket."}
            </p>
          </div>

          {hasLayoutImage && (
            <button
              type="button"
              onClick={openZoom}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <svg
                className="w-3.5 h-3.5 text-[#1D63E8]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
              <span>Perbesar Denah</span>
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {hasLayoutImage ? (
            <div className="relative group rounded-xl border border-slate-200 bg-slate-50/80 overflow-hidden">
              <button
                type="button"
                onClick={openZoom}
                className="block w-full text-left cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#1D63E8]"
                aria-label="Perbesar gambar denah venue"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={normalizedUrl}
                  alt={
                    venueName ? `Denah ${venueName}` : "Denah area venue acara"
                  }
                  onError={() => setBrokenImageUrl(normalizedUrl)}
                  className="w-full max-h-[400px] object-contain mx-auto transition duration-200 group-hover:scale-[1.01]"
                />
              </button>
              <div className="px-3.5 py-2 border-t border-slate-200/70 bg-white/90 flex items-center justify-between text-[11px] text-slate-500">
                <span>Klik gambar atau tombol di atas untuk memperbesar denah</span>
                {areas.some(
                  (a) => (a.venueAreaType || "").toLowerCase() === "seating"
                ) && (
                  <span className="font-medium text-[#1D63E8]">
                    Kursi area seating dialokasikan otomatis
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Denah venue belum tersedia
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Anda tetap dapat memilih area tiket yang tersedia pada daftar di
                bawah ini.
              </p>
            </div>
          )}

          {areas.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Area Tiket Tersedia ({areas.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {areas.map((area) => {
                  const isSeating =
                    (area.venueAreaType || "").toLowerCase() === "seating";
                  const soldOut =
                    !area.available ||
                    (typeof area.remainingQuota === "number" &&
                      area.remainingQuota <= 0);
                  return (
                    <div
                      key={area.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                        soldOut
                          ? "bg-slate-50 border-slate-200 text-slate-400"
                          : "bg-slate-50/60 border-slate-200/90 text-slate-700"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 truncate">
                            {area.venueAreaName || area.name}
                          </span>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              isSeating
                                ? "bg-blue-50 text-[#1D63E8] border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {isSeating ? "Seating" : "Standing"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {soldOut
                            ? "Tiket habis"
                            : typeof area.remainingQuota === "number"
                            ? `Tersisa ${area.remainingQuota.toLocaleString("id-ID")} tiket`
                            : "Tersedia"}
                        </p>
                      </div>
                      <span className="font-bold text-slate-900 shrink-0">
                        {formatRupiah(area.price)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {isZoomOpen && hasLayoutImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex flex-col p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Tampilan penuh denah venue"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="max-w-5xl w-full mx-auto flex flex-col max-h-full bg-white rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {venueName ? `Denah ${venueName}` : "Denah Venue"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Zoom {Math.round(zoomScale * 100)}%
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setZoomScale((prev) => Math.max(0.75, +(prev - 0.25).toFixed(2)))
                  }
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Perkecil denah"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoomScale((prev) => Math.min(2.5, +(prev + 0.25).toFixed(2)))
                  }
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Perbesar denah"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(false)}
                  className="ml-2 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={normalizedUrl}
                alt={venueName ? `Denah ${venueName}` : "Denah area venue acara"}
                style={{ transform: `scale(${zoomScale})` }}
                className="max-w-full max-h-[75vh] object-contain origin-center transition-transform duration-150 rounded-lg shadow-sm bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
