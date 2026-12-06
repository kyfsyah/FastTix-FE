"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BackendEvent, EventPayload, eventService } from "@/lib/event";
import { categoryService, EventCategory } from "@/lib/category";
import { Singer, singerService } from "@/lib/singer";
import { Band, bandService } from "@/lib/band";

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
  const [editingEvent, setEditingEvent] = useState<BackendEvent | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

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
                <th className="py-3 px-4 text-right w-40">Actions</th>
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
                      <div className="font-semibold text-slate-900">
                        {evt.nama_konser}
                      </div>
                      {evt.venue?.nama && (
                        <div className="text-xs text-slate-500">
                          {evt.venue.nama}
                          {evt.venue.kota ? `, ${evt.venue.kota}` : ""}
                        </div>
                      )}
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
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(evt)}
                        className="px-3 py-1.5 rounded border border-[#1D63E8] text-[#1D63E8] hover:bg-[#1D63E8] hover:text-white text-xs font-medium transition cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === evt.id}
                        onClick={() => handleDelete(evt)}
                        className="px-3 py-1.5 rounded border border-rose-500 text-rose-600 hover:bg-rose-500 hover:text-white text-xs font-medium transition cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === evt.id ? "..." : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Poster Image URL
                </label>
                <input
                  type="text"
                  value={form.foto}
                  onChange={(e) => setForm({ ...form, foto: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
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
