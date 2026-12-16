"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface TicketQRCodeProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
  showDownload?: boolean;
  downloadFilename?: string;
}

/**
 * Generates a scannable ISO QR code image encoding the exact ticket qr_token UUID
 * expected by POST /api/organizer/tickets/check-in.
 */
export default function TicketQRCode({
  value,
  size = 196,
  label = "QR Code Check-In",
  className = "",
  showDownload = false,
  downloadFilename = "fasttix-qr-ticket.png",
}: TicketQRCodeProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const normalized = (value || "").trim();
    if (!normalized) {
      return;
    }

    QRCode.toDataURL(normalized, {
      width: Math.max(size * 2, 320),
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setDataUrl(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!value.trim() || error) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center p-4 ${className}`}
        style={{ width: size, height: size }}
      >
        <span className="text-[11px] font-medium text-slate-400">
          QR belum tersedia
        </span>
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className={`animate-pulse rounded-xl bg-slate-100 ${className}`}
        style={{ width: size, height: size }}
        aria-label="Generating QR code"
      />
    );
  }

  return (
    <div className={`inline-flex flex-col items-center gap-2 ${className}`}>
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dataUrl}
          alt={label}
          width={size}
          height={size}
          className="block rounded-md"
          style={{ width: size, height: size, imageRendering: "pixelated" }}
        />
      </div>
      {showDownload && (
        <a
          href={dataUrl}
          download={downloadFilename}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition"
        >
          <svg
            className="w-3.5 h-3.5 text-[#1D63E8]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
            />
          </svg>
          Unduh QR
        </a>
      )}
    </div>
  );
}
