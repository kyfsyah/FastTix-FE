"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackendEvent, EventPayload, eventService } from "@/lib/event";
import { categoryService, EventCategory } from "@/lib/category";
import { Singer, singerService } from "@/lib/singer";
import { Band, bandService } from "@/lib/band";
import TableActionMenu from "@/app/components/dashboard/common/TableActionMenu";

const EVENT_STATUSES = [
  "draft",
  "upcoming",
  "ongoing",
  "completed",
  "cancelled",
] as const;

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

const EMPTY_FORM: EventFormState = {
  nama_konser: "",
  category_id: "",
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

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function statusBadgeClass(status: string): string {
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

export default function DashboardEventsPage() {
  const [events, setEvents] = useState<BackendEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [singers, setSingers] = useState<Singer[]>([]);
  const [bands, setBands] = useState<Band[]>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingEvent, setViewingEvent] = useState<BackendEvent | null>(null);
  const [editingEvent, setEditingEvent] = useState<BackendEvent | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string>("");
  const [posterFileName, setPosterFileName] = useState<string>("");
  const [isDraggingPoster, setIsDraggingPoster] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [evList, catList, singerList, bandList] = await Promise.all([
        eventService.getAll(statusFilter || undefined, {
          authenticated: true,
          throwOnError: true,
        }),
        categoryService.getAll(),
        singerService.getAll(),
        bandService.getAll(),
      ]);
      setEvents(evList);
      setCategories(catList);
      setSingers(singerList);
      setBands(bandList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [evList, catList, singerList, bandList] = await Promise.all([
          eventService.getAll(statusFilter || undefined, {
            authenticated: true,
            throwOnError: true,
          }),
          categoryService.getAll(),
          singerService.getAll(),
          bandService.getAll(),
        ]);
        if (!cancelled) {
          setEvents(evList);
          setCategories(catList);
          setSingers(singerList);
          setBands(bandList);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load events"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (evt) =>
        evt.nama_konser.toLowerCase().includes(q) ||
        (evt.category?.nama_kategori || "").toLowerCase().includes(q) ||
        (evt.venue?.nama || "").toLowerCase().includes(q) ||
        (evt.organizer?.nama_organizer || "").toLowerCase().includes(q)
    );
  }, [events, search]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setPosterPreviewUrl("");
    setPosterFileName("");
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : "",
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEditModal = (evt: BackendEvent) => {
    setEditingEvent(evt);
    setPosterPreviewUrl(evt.foto || "");
    setPosterFileName("");
    const singerIds = (evt.performers || [])
      .map((p) => p.singer_id ?? p.singer?.id)
      .filter((id): id is number => typeof id === "number" && id > 0);
    const bandIds = (evt.performers || [])
      .map((p) => p.band_id ?? p.band?.id)
      .filter((id): id is number => typeof id === "number" && id > 0);

    setForm({
      nama_konser: evt.nama_konser || "",
      category_id: evt.category_id ? String(evt.category_id) : "",
      tanggal_mulai: toDatetimeLocalValue(evt.tanggal_mulai),
      tanggal_selesai: toDatetimeLocalValue(evt.tanggal_selesai),
      status: evt.status || "draft",
      penjualan_dibuka: Boolean(evt.penjualan_dibuka),
      venue_id: evt.venue_id ? String(evt.venue_id) : "",
      organizer_id: evt.organizer_id ? String(evt.organizer_id) : "",
      foto: evt.foto || "",
      deskripsi: evt.deskripsi || "",
      singerIds,
      bandIds,
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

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
    setSuccess(null);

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
        setSuccess(res.message || "Event updated successfully");
      } else {
        const res = await eventService.create(payload);
        setSuccess(res.message || "Event created successfully");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (evt: BackendEvent) => {
    if (!window.confirm(`Delete event "${evt.nama_konser}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);
    try {
      setDeletingId(evt.id);
      const res = await eventService.delete(evt.id);
      setSuccess(res.message || "Event deleted successfully");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete event");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Events</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, schedule, and manage your live events and concerts.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          + Add Event
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event title, category, venue, or organizer..."
              className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
            >
              <option value="">All Statuses</option>
              {EVENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredEvents.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Event Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Ticket Sales</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No events found.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{evt.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-9 rounded-md bg-slate-100 border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center text-slate-300">
                          {evt.foto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={evt.foto}
                              alt={evt.nama_konser}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <svg
                              className="w-4 h-4"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            >
                              <rect x="3" y="3" width="18" height="18" rx="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <polyline points="21 15 16 10 5 21" />
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate max-w-[240px]">
                            {evt.nama_konser}
                          </div>
                          {evt.venue?.nama && (
                            <div className="text-xs text-slate-500 truncate max-w-[240px]">
                              {evt.venue.nama}
                              {evt.venue.kota ? `, ${evt.venue.kota}` : ""}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {evt.category?.nama_kategori || `#${evt.category_id}`}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap text-xs">
                      {evt.tanggal_mulai
                        ? new Date(evt.tanggal_mulai).toLocaleString("en-US", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
                          evt.status
                        )}`}
                      >
                        {evt.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {evt.penjualan_dibuka ? (
                        <span className="text-emerald-600 font-semibold">
                          Open
                        </span>
                      ) : (
                        <span className="text-slate-400">Closed</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${evt.nama_konser}`}
                        disabled={deletingId === evt.id}
                        onView={() => setViewingEvent(evt)}
                        onEdit={() => openEditModal(evt)}
                        onDelete={() => handleDelete(evt)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewingEvent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Event Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingEvent(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-sm">
              {viewingEvent.foto && (
                <div className="w-full aspect-[2.1/1] rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={viewingEvent.foto}
                    alt={viewingEvent.nama_konser}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-slate-400">
                    #{viewingEvent.id}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    {viewingEvent.nama_konser}
                  </h3>
                </div>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
                    viewingEvent.status
                  )}`}
                >
                  {viewingEvent.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Category
                  </p>
                  <p className="text-slate-800 mt-0.5">
                    {viewingEvent.category?.nama_kategori ||
                      `#${viewingEvent.category_id}`}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Ticket Sales
                  </p>
                  <p className="mt-0.5 font-semibold">
                    {viewingEvent.penjualan_dibuka ? (
                      <span className="text-emerald-600">Open</span>
                    ) : (
                      <span className="text-slate-500">Closed</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Start Date
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingEvent.tanggal_mulai
                      ? new Date(viewingEvent.tanggal_mulai).toLocaleString(
                          "en-US",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )
                      : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    End Date
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingEvent.tanggal_selesai
                      ? new Date(viewingEvent.tanggal_selesai).toLocaleString(
                          "en-US",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )
                      : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Venue
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingEvent.venue?.nama
                      ? `${viewingEvent.venue.nama}${
                          viewingEvent.venue.kota
                            ? `, ${viewingEvent.venue.kota}`
                            : ""
                        }`
                      : viewingEvent.venue_id
                        ? `Venue #${viewingEvent.venue_id}`
                        : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Organizer
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingEvent.organizer?.nama_organizer ||
                      (viewingEvent.organizer_id
                        ? `Organizer #${viewingEvent.organizer_id}`
                        : "-")}
                  </p>
                </div>
              </div>

              {viewingEvent.performers && viewingEvent.performers.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400 mb-1.5">
                    Performers
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingEvent.performers.map((p, idx) => {
                      const label =
                        p.singer?.nama_penyanyi ||
                        p.band?.nama_band ||
                        (p.singer_id
                          ? `Singer #${p.singer_id}`
                          : p.band_id
                            ? `Band #${p.band_id}`
                            : "Performer");
                      return (
                        <span
                          key={p.id ?? idx}
                          className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Description
                </p>
                <p className="text-slate-600 mt-0.5 whitespace-pre-line">
                  {viewingEvent.deskripsi || "-"}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingEvent(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingEvent;
                    setViewingEvent(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingEvent ? "Edit Event" : "Add Event"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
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
                    value={form.tanggal_selesai}
                    onChange={(e) =>
                      setForm({ ...form, tanggal_selesai: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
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
                    Venue ID (Optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.venue_id}
                    onChange={(e) =>
                      setForm({ ...form, venue_id: e.target.value })
                    }
                    placeholder="Venue ID"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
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
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="penjualan_dibuka"
                  type="checkbox"
                  checked={form.penjualan_dibuka}
                  onChange={(e) =>
                    setForm({ ...form, penjualan_dibuka: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1D63E8]"
                />
                <label
                  htmlFor="penjualan_dibuka"
                  className="text-xs font-semibold text-slate-700"
                >
                  Ticket sales open
                </label>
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
                  onClick={() => setIsModalOpen(false)}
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
      )}
    </div>
  );
}
