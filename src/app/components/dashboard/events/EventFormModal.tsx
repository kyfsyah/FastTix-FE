"use client";

import React, { useEffect, useRef, useState } from "react";
import { BackendEvent, EventPayload, eventService } from "@/lib/event";
import { EventCategory } from "@/lib/category";
import { Singer } from "@/lib/singer";
import { Band } from "@/lib/band";
import { Venue } from "@/lib/venue";

export const EVENT_STATUSES = [
  "draft",
  "upcoming",
  "ongoing",
  "completed",
  "cancelled",
] as const;

export function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case "upcoming":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "ongoing":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "completed":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

interface EventFormState {
  nama_konser: string;
  category_id: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: string;
  penjualan_dibuka: boolean;
  venue_id: string;
  organizer_id: string;
  foto: string;
  deskripsi: string;
  singerIds: number[];
  bandIds: number[];
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getTodayStartDatetimeLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}T00:00`;
}

function buildInitialForm(
  editingEvent: BackendEvent | null,
  categories: EventCategory[]
): EventFormState {
  if (!editingEvent) {
    return {
      nama_konser: "",
      category_id: categories[0] ? String(categories[0].id) : "",
      tanggal_mulai: "",
      tanggal_selesai: "",
      status: "draft",
      penjualan_dibuka: false,
      venue_id: "",
      organizer_id: "",
      foto: "",
      deskripsi: "",
      singerIds: [],
      bandIds: [],
    };
  }

  const singerIds = (editingEvent.performers || [])
    .map((p) => p.singer_id ?? p.singer?.id)
    .filter((id): id is number => typeof id === "number" && id > 0);
  const bandIds = (editingEvent.performers || [])
    .map((p) => p.band_id ?? p.band?.id)
    .filter((id): id is number => typeof id === "number" && id > 0);

  return {
    nama_konser: editingEvent.nama_konser || "",
    category_id: editingEvent.category_id ? String(editingEvent.category_id) : "",
    tanggal_mulai: toDatetimeLocalValue(editingEvent.tanggal_mulai),
    tanggal_selesai: toDatetimeLocalValue(editingEvent.tanggal_selesai),
    status: editingEvent.status || "draft",
    penjualan_dibuka: Boolean(editingEvent.penjualan_dibuka),
    venue_id: editingEvent.venue_id ? String(editingEvent.venue_id) : "",
    organizer_id: editingEvent.organizer_id
      ? String(editingEvent.organizer_id)
      : "",
    foto: editingEvent.foto || "",
    deskripsi: editingEvent.deskripsi || "",
    singerIds,
    bandIds,
  };
}

interface EventFormModalProps {
  editingEvent: BackendEvent | null;
  categories: EventCategory[];
  singers: Singer[];
  bands: Band[];
  venues: Venue[];
  isGlobalAdmin: boolean;
  onClose: () => void;
  onSaved: (message: string, savedEvent?: BackendEvent) => Promise<void> | void;
}

export default function EventFormModal({
  editingEvent,
  categories,
  singers,
  bands,
  venues,
  isGlobalAdmin,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const [form, setForm] = useState<EventFormState>(() =>
    buildInitialForm(editingEvent, categories)
  );
  const [minStartDate] = useState<string>(() => {
    const todayMin = getTodayStartDatetimeLocal();
    if (editingEvent) {
      const existingStartLocal = toDatetimeLocalValue(editingEvent.tanggal_mulai);
      if (existingStartLocal && existingStartLocal < todayMin) {
        return "";
      }
    }
    return todayMin;
  });
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string>(
    () => editingEvent?.foto || ""
  );
  const [posterFileName, setPosterFileName] = useState<string>("");
  const [isDraggingPoster, setIsDraggingPoster] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  const toggleId = (list: number[], id: number) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const handlePosterFile = (file: File) => {
    setError(null);

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];
    if (!allowedTypes.includes(file.type)) {
      setError("Invalid image format. Please upload JPG, PNG, WebP, or GIF.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Poster image must be 5 MB or smaller.");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPosterPreviewUrl(previewUrl);
    setPosterFileName(file.name);

    if (posterInputRef.current) {
      posterInputRef.current.value = "";
    }
  };

  const handleRemovePoster = () => {
    setPosterPreviewUrl("");
    setPosterFileName("");
    setForm((prev) => ({ ...prev, foto: "" }));
  };

  const handlePosterInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handlePosterFile(file);
    }
  };

  const handlePosterDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPoster(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handlePosterFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.nama_konser.trim()) {
      setError("Event title is required");
      return;
    }
    if (!form.category_id) {
      setError("Event category is required");
      return;
    }
    if (!form.tanggal_mulai) {
      setError("Start date is required");
      return;
    }

    const startDate = new Date(form.tanggal_mulai);
    if (isNaN(startDate.getTime())) {
      setError("Invalid start date format");
      return;
    }

    if (minStartDate && form.tanggal_mulai < minStartDate) {
      setError("Start date cannot be earlier than today.");
      return;
    }

    const payload: EventPayload = {
      nama_konser: form.nama_konser.trim(),
      category_id: Number(form.category_id),
      tanggal_mulai: startDate.toISOString(),
      status: form.status,
      penjualan_dibuka: form.penjualan_dibuka,
      deskripsi: form.deskripsi.trim() || undefined,
      foto: form.foto.trim() || undefined,
      performers: [
        ...form.singerIds.map((singer_id) => ({ singer_id })),
        ...form.bandIds.map((band_id) => ({ band_id })),
      ],
    };

    if (form.tanggal_selesai) {
      const endDate = new Date(form.tanggal_selesai);
      if (isNaN(endDate.getTime())) {
        setError("Invalid end date format");
        return;
      }
      payload.tanggal_selesai = endDate.toISOString();
    }

    if (form.venue_id.trim()) {
      payload.venue_id = Number(form.venue_id.trim());
    }

    if (form.organizer_id.trim()) {
      payload.organizer_id = Number(form.organizer_id.trim());
    }

    try {
      setSubmitting(true);
      if (editingEvent) {
        const res = await eventService.update(editingEvent.id, payload);
        await onSaved(res.message || "Event updated successfully", res.data);
      } else {
        const res = await eventService.create(payload);
        await onSaved(res.message || "Event created successfully", res.data);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingEvent ? "Edit Event" : "Add Event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-4 max-h-[80vh] overflow-y-auto"
        >
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Event Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.nama_konser}
                onChange={(e) =>
                  setForm({ ...form, nama_konser: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Event Category <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.category_id}
                onChange={(e) =>
                  setForm({ ...form, category_id: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                <option value="">-- Select Category --</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                min={minStartDate || undefined}
                value={form.tanggal_mulai}
                onChange={(e) =>
                  setForm({ ...form, tanggal_mulai: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="datetime-local"
                min={form.tanggal_mulai || minStartDate || undefined}
                value={form.tanggal_selesai}
                onChange={(e) =>
                  setForm({ ...form, tanggal_selesai: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                {EVENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ticket Sales
              </label>
              <select
                value={form.penjualan_dibuka ? "open" : "closed"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    penjualan_dibuka: e.target.value === "open",
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                <option value="closed">Closed (Users cannot buy tickets)</option>
                <option value="open">Open (Users can buy tickets)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Venue
              </label>
              <select
                value={form.venue_id}
                onChange={(e) => setForm({ ...form, venue_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                <option value="">-- No Venue --</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nama} ({v.kota})
                  </option>
                ))}
              </select>
            </div>

            {isGlobalAdmin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organizer ID (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.organizer_id}
                  onChange={(e) =>
                    setForm({ ...form, organizer_id: e.target.value })
                  }
                  placeholder="Organizer ID"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Poster Image
            </label>

            <input
              ref={posterInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handlePosterInputChange}
              className="hidden"
            />

            {posterPreviewUrl ? (
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="relative w-full aspect-[2.1/1] bg-slate-100 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={posterPreviewUrl}
                    alt="Event poster preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-slate-200/80 bg-white">
                  <span className="text-xs text-slate-500 truncate">
                    {posterFileName || "Poster selected"}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => posterInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium transition cursor-pointer"
                    >
                      Change Image
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePoster}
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
                onClick={() => posterInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    posterInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPoster(true);
                }}
                onDragLeave={() => setIsDraggingPoster(false)}
                onDrop={handlePosterDrop}
                className={`w-full rounded-xl border-2 border-dashed px-4 py-7 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                  isDraggingPoster
                    ? "border-[#1D63E8] bg-blue-50/50"
                    : "border-slate-300 hover:border-[#1D63E8]/70 hover:bg-slate-50/80"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#EEF4FF] text-[#1D63E8] flex items-center justify-center mb-2.5">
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
                  JPG, PNG, WebP, or GIF (max. 5 MB)
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.deskripsi}
              onChange={(e) =>
                setForm({ ...form, deskripsi: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
            />
          </div>

          {(singers.length > 0 || bands.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="border border-slate-200 rounded-md p-3">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Performers: Singers
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5">
                  {singers.length === 0 ? (
                    <p className="text-xs text-slate-400">No singers yet</p>
                  ) : (
                    singers.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={form.singerIds.includes(s.id)}
                          onChange={() =>
                            setForm({
                              ...form,
                              singerIds: toggleId(form.singerIds, s.id),
                            })
                          }
                          className="accent-[#1D63E8]"
                        />
                        <span>{s.nama_penyanyi}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Performers: Bands
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5">
                  {bands.length === 0 ? (
                    <p className="text-xs text-slate-400">No bands yet</p>
                  ) : (
                    bands.map((b) => (
                      <label
                        key={b.id}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={form.bandIds.includes(b.id)}
                          onChange={() =>
                            setForm({
                              ...form,
                              bandIds: toggleId(form.bandIds, b.id),
                            })
                          }
                          className="accent-[#1D63E8]"
                        />
                        <span>{b.nama_band}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
