"use client";

import React from "react";

interface VenueMapProps {
  venueName?: string;
  address?: string;
  city?: string;
  province?: string;
}

export default function VenueMap({
  venueName = "Gedung Societet Militaire, Taman Budaya Yogyakarta",
  address = "Jl. Sriwedani No.1, Ngupasan, Kec. Gondomanan",
  city = "Kota Yogyakarta",
  province = "Daerah Istimewa Yogyakarta",
}: VenueMapProps) {
  const fullAddress = `${venueName}, ${address}, ${city}, ${province}`;
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${venueName} ${city}`
  )}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <svg
            className="w-5 h-5 text-[#1D63E8]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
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
          Lokasi Acara
        </h3>
        <a
          href={gmapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[#1D63E8] hover:underline inline-flex items-center gap-1"
        >
          Buka di Google Maps
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-bold text-slate-900">{venueName}</h4>
        <p className="text-xs text-slate-600 leading-relaxed">{fullAddress}</p>
      </div>

      {/* Visual Map Mockup / Container */}
      <div className="mt-4 relative w-full h-44 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
        {/* Subtle grid pattern background to mimic map styling */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(#94a3b8 1px, transparent 1px), radial-gradient(#94a3b8 1px, #f8fafc 1px)",
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 10px 10px",
          }}
        />
        
        {/* Simulated map pin & roads */}
        <div className="absolute w-3/4 h-0.5 bg-slate-300 -rotate-12" />
        <div className="absolute h-3/4 w-0.5 bg-slate-300 rotate-45" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-10 h-10 rounded-full bg-[#1D63E8] text-white flex items-center justify-center shadow-lg animate-bounce">
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2.5"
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
          <span className="mt-1 px-3 py-1 rounded-full bg-slate-900/90 text-white text-[11px] font-bold shadow-md">
            {venueName.split(",")[0]}
          </span>
        </div>

        <a
          href={gmapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-xs font-bold shadow-sm border border-slate-200 transition"
        >
          Lihat Peta Lengkap →
        </a>
      </div>

      {/* Facilities row */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-slate-500 font-medium">Fasilitas Venue:</span>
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
  );
}
