"use client";

import React, { useEffect, useState } from "react";

interface VenueMapProps {
  venueName?: string;
  address?: string;
  city?: string;
  province?: string;
  layoutImageUrl?: string | null;
}

export default function VenueMap({
  venueName = "Lokasi Acara",
  address = "",
  city = "",
  province = "",
  layoutImageUrl = null,
}: VenueMapProps) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLightboxOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLightboxOpen]);

  const addressParts = [address, city, province]
    .map((part) => part.trim())
    .filter(Boolean);
  const fullAddress = addressParts.join(", ");
  const mapsQuery = [venueName, ...addressParts].filter(Boolean).join(", ");
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    mapsQuery
  )}`;
  const cleanLayoutUrl = layoutImageUrl?.trim() || "";

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <svg
              className="w-5 h-5 text-[#1D63E8]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            Lokasi &amp; Denah Acara
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-slate-50/80 border border-slate-200/80 p-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] text-[#1D63E8] flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>
            <div className="min-w-0 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">{venueName}</h4>
              {fullAddress ? (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {fullAddress}
                </p>
              ) : (
                <p className="text-xs text-slate-400">
                  Detail alamat lokasi tersedia di Google Maps.
                </p>
              )}
            </div>
          </div>

          <a
            href={gmapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-bold shadow-xs hover:shadow-sm transition shrink-0 whitespace-nowrap"
          >
            <span>Buka di Google Maps</span>
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        </div>

        {/* Venue Layout / Denah Venue */}
        {cleanLayoutUrl && (
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Denah Venue ({venueName})
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  className="font-semibold text-[#1D63E8] hover:underline cursor-pointer"
                >
                  Perbesar Denah
                </button>
                <a
                  href={cleanLayoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-500 hover:text-slate-800 transition"
                >
                  Buka Tab Baru ↗
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50 p-2 overflow-hidden hover:border-[#1D63E8]/50 transition cursor-zoom-in block"
              aria-label={`Perbesar denah ${venueName}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cleanLayoutUrl}
                alt={`Denah venue ${venueName}`}
                className="w-full max-h-80 object-contain rounded-lg mx-auto"
              />
            </button>
          </div>
        )}

        {/* Facilities row */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">
            Fasilitas Venue:
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            🅿️ Area Parkir
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            🚻 Toilet
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            🕌 Musholla
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            ♿ Akses Ramah Disabilitas
          </span>
        </div>
      </div>

      {/* Lightbox Modal for Full Denah View */}
      {isLightboxOpen && cleanLayoutUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Denah ${venueName}`}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-900 truncate">
                Denah Venue — {venueName}
              </h4>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center text-lg leading-none cursor-pointer"
                aria-label="Tutup denah"
              >
                ×
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cleanLayoutUrl}
                alt={`Denah venue ${venueName}`}
                className="max-h-[78vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
