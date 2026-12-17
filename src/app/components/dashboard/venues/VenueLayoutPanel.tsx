"use client";

import React, { useRef, useState } from "react";
import { eventService } from "@/lib/event";
import { ALLOWED_UPLOAD_MIME_TYPES, validatePhotoFile } from "@/lib/upload";
import { Venue, venueService } from "@/lib/venue";

interface VenueLayoutPanelProps {
  venue: Venue;
  compact?: boolean;
  onUpdated: (updatedVenue: Venue, message: string) => void;
  onError: (message: string | null) => void;
}

export default function VenueLayoutPanel({
  venue,
  compact = false,
  onUpdated,
  onError,
}: VenueLayoutPanelProps) {
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isBusy = uploading || deleting;
  const layoutUrl = venue.layout_image_url?.trim() || "";

  const handleFile = async (file: File) => {
    if (isBusy) return;
    onError(null);

    const validationError = validatePhotoFile(file);
    if (validationError) {
      onError(validationError);
      return;
    }

    try {
      setUploading(true);
      const hasExisting = Boolean(layoutUrl);
      const res = await venueService.uploadLayout(
        venue.id,
        file,
        hasExisting
      );
      eventService.clearCache();
      onUpdated(
        res.data,
        res.message ||
          (hasExisting
            ? "Venue layout replaced successfully."
            : "Venue layout uploaded successfully.")
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to upload venue layout."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (file) {
      void handleFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleDelete = async () => {
    if (isBusy || !layoutUrl) return;
    if (!window.confirm(`Remove the venue layout image for "${venue.nama}"?`)) {
      return;
    }

    try {
      setDeleting(true);
      onError(null);
      const res = await venueService.deleteLayout(venue.id);
      eventService.clearCache();
      onUpdated(res.data, res.message || "Venue layout removed successfully.");
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to delete venue layout."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={
        compact
          ? "rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
          : "bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden"
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
        onChange={handleInputChange}
        className="hidden"
      />

      <div
        className={
          compact
            ? "flex flex-wrap items-center justify-between gap-2"
            : "p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        }
      >
        <div>
          <h2
            className={
              compact
                ? "text-xs font-semibold text-slate-800"
                : "text-base font-bold text-slate-900"
            }
          >
            Venue Layout (Denah / Seating Plan)
          </h2>
          {!compact && (
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a venue map image (JPG, PNG, or WebP, max 5 MB) so ticket
              buyers can view stage and area positions.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {layoutUrl && !compact && (
            <a
              href={layoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
            >
              Open Full Size ↗
            </a>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center px-3 py-1.5 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {uploading
              ? "Uploading..."
              : layoutUrl
                ? "Replace Layout"
                : "Upload Layout"}
          </button>
          {layoutUrl && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDelete()}
              className="inline-flex items-center justify-center px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {deleting ? "Removing..." : "Delete Layout"}
            </button>
          )}
        </div>
      </div>

      <div className={compact ? "" : "p-4"}>
        {layoutUrl ? (
          <div className="relative rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={layoutUrl}
              alt={`${venue.nama} layout map`}
              className={`w-full object-contain rounded-lg ${
                compact ? "max-h-44" : "max-h-[420px]"
              }`}
            />
            {isBusy && (
              <div className="absolute inset-0 bg-slate-900/45 flex items-center justify-center text-white text-xs font-semibold">
                {uploading ? "Uploading venue layout..." : "Removing layout..."}
              </div>
            )}
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isBusy) inputRef.current?.click();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !isBusy) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isBusy) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed text-center transition cursor-pointer ${
              compact ? "p-4" : "p-8"
            } ${
              isDragging
                ? "border-[#1D63E8] bg-blue-50/60"
                : "border-slate-300 bg-slate-50/60 hover:border-[#1D63E8] hover:bg-blue-50/20"
            } ${isBusy ? "opacity-60 pointer-events-none" : ""}`}
          >
            <p className="text-xs font-semibold text-slate-700">
              {uploading
                ? "Uploading venue layout..."
                : "Click to upload or drag & drop venue layout"}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              JPG, PNG, or WebP (max. 5 MB)
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
