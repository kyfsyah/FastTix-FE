"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  uploadService,
  UploadPhotoTarget,
  validatePhotoFile,
} from "@/lib/upload";

interface PhotoUploadFieldProps {
  label: string;
  value: string;
  target: UploadPhotoTarget;
  organizerId?: number | string;
  aspectClassName?: string;
  onChange: (url: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  onError?: (message: string | null) => void;
}

export default function PhotoUploadField({
  label,
  value,
  target,
  organizerId,
  aspectClassName = "aspect-[2.1/1]",
  onChange,
  onUploadingChange,
  onError,
}: PhotoUploadFieldProps) {
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string>("");
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (localPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const setUploadState = (next: boolean) => {
    setUploading(next);
    onUploadingChange?.(next);
  };

  const reportError = (msg: string | null) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const handleFile = async (file: File) => {
    reportError(null);

    const validationError = validatePhotoFile(file);
    if (validationError) {
      reportError(validationError);
      return;
    }

    const seq = ++uploadSeqRef.current;
    const blobUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(blobUrl);
    setSelectedFileName(file.name);

    if (inputRef.current) {
      inputRef.current.value = "";
    }

    try {
      setUploadState(true);
      const uploaded = await uploadService.uploadPhoto(target, file, {
        organizerId,
      });

      if (uploadSeqRef.current !== seq) {
        return;
      }

      onChange(uploaded.url);
      setLocalPreviewUrl("");
    } catch (err) {
      if (uploadSeqRef.current !== seq) {
        return;
      }
      setLocalPreviewUrl("");
      setSelectedFileName("");
      reportError(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      if (uploadSeqRef.current === seq) {
        setUploadState(false);
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleRemove = () => {
    uploadSeqRef.current += 1;
    setUploadState(false);
    setLocalPreviewUrl("");
    setSelectedFileName("");
    reportError(null);
    onChange("");
  };

  const previewUrl = localPreviewUrl || value;

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
      </label>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="hidden"
      />

      {previewUrl ? (
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
          <div
            className={`relative w-full ${aspectClassName} bg-slate-100 overflow-hidden`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`${label} preview`}
              className="w-full h-full object-cover"
            />
            {uploading && (
              <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-full bg-white text-slate-800 text-xs font-semibold shadow-sm">
                  Uploading image...
                </span>
              </div>
            )}
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-slate-200/80 bg-white">
            <span className="text-xs text-slate-500 truncate">
              {uploading
                ? `Uploading ${selectedFileName || "image"}...`
                : selectedFileName || "Image uploaded"}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                Change Image
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="px-3 py-1.5 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!uploading && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`w-full rounded-xl border-2 border-dashed px-4 py-6 flex flex-col items-center justify-center text-center transition cursor-pointer ${
            isDragging
              ? "border-[#1D63E8] bg-blue-50/50"
              : "border-slate-300 hover:border-[#1D63E8]/70 hover:bg-slate-50/80"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-[#EEF4FF] text-[#1D63E8] flex items-center justify-center mb-2">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-800">
            Click to upload or drag &amp; drop
          </p>
          <p className="text-xs text-slate-400 mt-1">
            JPG, PNG, or WebP (max. 5 MB)
          </p>
        </div>
      )}

      {localError && !onError && (
        <p className="text-xs text-rose-600 mt-1.5">{localError}</p>
      )}
    </div>
  );
}
