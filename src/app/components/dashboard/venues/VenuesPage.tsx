"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Venue, VenuePayload, venueService } from "@/lib/venue";
import TableActionMenu from "../common/TableActionMenu";
import VenueLayoutPanel from "./VenueLayoutPanel";

interface VenueFormState {
  nama: string;
  alamat: string;
  kota: string;
  provinsi: string;
  negara: string;
  kapasitas_total: string;
  foto: string;
  deskripsi: string;
}

const EMPTY_FORM: VenueFormState = {
  nama: "",
  alamat: "",
  kota: "",
  provinsi: "",
  negara: "Indonesia",
  kapasitas_total: "",
  foto: "",
  deskripsi: "",
};

export default function VenuesPage() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [form, setForm] = useState<VenueFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadVenues = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await venueService.getAll({ throwOnError: true });
      setVenues(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load venues");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await venueService.getAll({ throwOnError: true });
        if (!cancelled) {
          setVenues(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load venues"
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
  }, []);

  const filteredVenues = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return venues;
    return venues.filter(
      (v) =>
        v.nama.toLowerCase().includes(q) ||
        v.kota.toLowerCase().includes(q) ||
        v.alamat.toLowerCase().includes(q) ||
        (v.provinsi || "").toLowerCase().includes(q)
    );
  }, [venues, search]);

  const openCreateModal = () => {
    setEditingVenue(null);
    setForm(EMPTY_FORM);
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEditModal = (venue: Venue) => {
    setEditingVenue(venue);
    setForm({
      nama: venue.nama || "",
      alamat: venue.alamat || "",
      kota: venue.kota || "",
      provinsi: venue.provinsi || "",
      negara: venue.negara || "",
      kapasitas_total: String(venue.kapasitas_total ?? 0),
      foto: venue.foto || "",
      deskripsi: venue.deskripsi || "",
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanName = form.nama.trim();
    const cleanAddress = form.alamat.trim();
    const cleanCity = form.kota.trim();
    const capNum = Number(form.kapasitas_total);

    if (!cleanName || !cleanAddress || !cleanCity) {
      setError("Venue name, address, and city are required.");
      return;
    }

    if (
      form.kapasitas_total.trim() === "" ||
      !Number.isInteger(capNum) ||
      capNum < 0
    ) {
      setError("Total capacity must be a non-negative whole number.");
      return;
    }

    const payload: VenuePayload = {
      nama: cleanName,
      alamat: cleanAddress,
      kota: cleanCity,
      provinsi: form.provinsi.trim() || null,
      negara: form.negara.trim() || null,
      foto: form.foto.trim() || null,
      deskripsi: form.deskripsi.trim() || null,
      kapasitas_total: capNum,
    };

    try {
      setSubmitting(true);
      if (editingVenue) {
        const res = await venueService.update(editingVenue.id, payload);
        setSuccess(res.message || "Venue updated successfully");
      } else {
        const res = await venueService.create(payload);
        setSuccess(res.message || "Venue created successfully");
      }
      setIsModalOpen(false);
      await loadVenues();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save venue");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (venue: Venue) => {
    if (!window.confirm(`Delete venue "${venue.nama}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      setDeletingId(venue.id);
      const res = await venueService.delete(venue.id);
      setSuccess(res.message || "Venue deleted successfully");
      await loadVenues();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete venue");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Venues</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage concert venues, capacity, areas, and seating configurations.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          Add Venue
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
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search venue name, address, city, or province..."
            className="w-full sm:w-96 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
          />
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredVenues.length} venues
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Venue</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Capacity</th>
                <th className="py-3 px-4">Areas &amp; Seats</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading venues...
                  </td>
                </tr>
              ) : filteredVenues.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No venues found.
                  </td>
                </tr>
              ) : (
                filteredVenues.map((venue) => (
                  <tr key={venue.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{venue.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/venues/${venue.id}`}
                          className="font-semibold text-slate-900 hover:text-[#1D63E8] transition"
                        >
                          {venue.nama}
                        </Link>
                        {venue.layout_image_url && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                            Layout ✓
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate max-w-xs">
                        {venue.alamat}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <div>{venue.kota}</div>
                      {venue.provinsi && (
                        <div className="text-xs text-slate-400">
                          {venue.provinsi}
                          {venue.negara ? `, ${venue.negara}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {venue.kapasitas_total.toLocaleString("en-US")}
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/dashboard/venues/${venue.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EEF4FF] text-[#1D63E8] hover:bg-blue-100 text-xs font-semibold transition"
                      >
                        Manage Areas &amp; Seats
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${venue.nama}`}
                        disabled={deletingId === venue.id}
                        viewHref={`/dashboard/venues/${venue.id}`}
                        onEdit={() => openEditModal(venue)}
                        onDelete={() => handleDelete(venue)}
                      />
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
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingVenue ? "Edit Venue" : "Add Venue"}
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

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Venue Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="e.g. Gelora Bung Karno"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Capacity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.kapasitas_total}
                    onChange={(e) =>
                      setForm({ ...form, kapasitas_total: e.target.value })
                    }
                    placeholder="50000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Street Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Jl. Pintu Satu Senayan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.kota}
                    onChange={(e) => setForm({ ...form, kota: e.target.value })}
                    placeholder="Jakarta Pusat"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Province
                  </label>
                  <input
                    type="text"
                    value={form.provinsi}
                    onChange={(e) =>
                      setForm({ ...form, provinsi: e.target.value })
                    }
                    placeholder="DKI Jakarta"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={form.negara}
                    onChange={(e) =>
                      setForm({ ...form, negara: e.target.value })
                    }
                    placeholder="Indonesia"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Photo URL
                </label>
                <input
                  type="text"
                  value={form.foto}
                  onChange={(e) => setForm({ ...form, foto: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>

              {editingVenue && (
                <VenueLayoutPanel
                  venue={editingVenue}
                  compact
                  onUpdated={(updatedVenue, msg) => {
                    setEditingVenue(updatedVenue);
                    setVenues((prev) =>
                      prev.map((v) =>
                        v.id === updatedVenue.id ? { ...v, ...updatedVenue } : v
                      )
                    );
                    setError(null);
                    setSuccess(msg);
                  }}
                  onError={(msg) => setError(msg)}
                />
              )}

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
