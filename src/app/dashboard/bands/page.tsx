"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Band, bandService } from "@/lib/band";
import TableActionMenu from "@/app/components/dashboard/common/TableActionMenu";
import PhotoUploadField from "@/app/components/dashboard/common/PhotoUploadField";

interface BandFormState {
  nama_band: string;
  genre: string;
  tahun_berdiri: string;
  asal: string;
  deskripsi: string;
  foto: string;
}

const EMPTY_FORM: BandFormState = {
  nama_band: "",
  genre: "",
  tahun_berdiri: "",
  asal: "",
  deskripsi: "",
  foto: "",
};

export default function BandsPage() {
  const [items, setItems] = useState<Band[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<Band | null>(null);
  const [editingItem, setEditingItem] = useState<Band | null>(null);
  const [form, setForm] = useState<BandFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await bandService.getAll({ throwOnError: true });
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bands");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await bandService.getAll({ throwOnError: true });
        if (!cancelled) {
          setItems(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load bands");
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

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.nama_band.toLowerCase().includes(q) ||
        (item.genre || "").toLowerCase().includes(q) ||
        (item.asal || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setUploadingPhoto(false);
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: Band) => {
    setEditingItem(item);
    setUploadingPhoto(false);
    setForm({
      nama_band: item.nama_band || "",
      genre: item.genre || "",
      tahun_berdiri:
        item.tahun_berdiri !== undefined && item.tahun_berdiri !== null
          ? String(item.tahun_berdiri)
          : "",
      asal: item.asal || "",
      deskripsi: item.deskripsi || "",
      foto: item.foto || "",
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanName = form.nama_band.trim();
    if (!cleanName) {
      setError("Band name is required");
      return;
    }
    if (uploadingPhoto) {
      setError("Please wait until photo upload finishes.");
      return;
    }

    let parsedYear: number | null = null;
    if (form.tahun_berdiri.trim()) {
      const yr = Number(form.tahun_berdiri.trim());
      if (!Number.isInteger(yr)) {
        setError("Founded year must be a whole number");
        return;
      }
      parsedYear = yr;
    }

    const payload = {
      nama_band: cleanName,
      genre: form.genre.trim() || null,
      tahun_berdiri: parsedYear,
      asal: form.asal.trim() || null,
      deskripsi: form.deskripsi.trim() || null,
      foto: form.foto.trim() || null,
    };

    try {
      setSubmitting(true);
      if (editingItem) {
        const res = await bandService.update(editingItem.id, payload);
        setSuccess(res.message || "Band updated successfully");
      } else {
        const res = await bandService.create(payload);
        setSuccess(res.message || "Band added successfully");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save band");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: Band) => {
    if (!window.confirm(`Delete band "${item.nama_band}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);
    try {
      setDeletingId(item.id);
      const res = await bandService.delete(item.id);
      setSuccess(res.message || "Band deleted successfully");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete band");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bands</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage music bands and group profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          + Add Band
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
            placeholder="Search band name, genre, or origin..."
            className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
          />
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredItems.length} bands
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Band Name</th>
                <th className="py-3 px-4">Genre</th>
                <th className="py-3 px-4">Founded</th>
                <th className="py-3 px-4">Origin</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading bands...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No bands found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{item.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {item.nama_band}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.genre || "-"}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.tahun_berdiri ?? "-"}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.asal || "-"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${item.nama_band}`}
                        disabled={deletingId === item.id}
                        onView={() => setViewingItem(item)}
                        onEdit={() => openEditModal(item)}
                        onDelete={() => handleDelete(item)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Band Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              {viewingItem.foto && (
                <div className="w-full h-44 rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={viewingItem.foto}
                    alt={viewingItem.nama_band}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Band Name
                  </p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {viewingItem.nama_band}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    ID
                  </p>
                  <p className="font-mono text-slate-700 mt-0.5">
                    #{viewingItem.id}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Genre
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.genre || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Founded Year
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.tahun_berdiri ?? "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Origin
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.asal || "-"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Description
                </p>
                <p className="text-slate-600 mt-0.5 whitespace-pre-line">
                  {viewingItem.deskripsi || "-"}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingItem(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingItem;
                    setViewingItem(null);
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
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingItem ? "Edit Band" : "Add Band"}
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Band Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.nama_band}
                  onChange={(e) =>
                    setForm({ ...form, nama_band: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Genre
                  </label>
                  <input
                    type="text"
                    value={form.genre}
                    onChange={(e) => setForm({ ...form, genre: e.target.value })}
                    placeholder="Indie Rock"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Founded Year
                  </label>
                  <input
                    type="number"
                    min={1800}
                    max={2100}
                    value={form.tahun_berdiri}
                    onChange={(e) =>
                      setForm({ ...form, tahun_berdiri: e.target.value })
                    }
                    placeholder="2015"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Origin
                  </label>
                  <input
                    type="text"
                    value={form.asal}
                    onChange={(e) => setForm({ ...form, asal: e.target.value })}
                    placeholder="Bandung"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <PhotoUploadField
                label="Band Photo"
                value={form.foto}
                target="band-photo"
                aspectClassName="aspect-[16/9]"
                onChange={(url) => setForm((prev) => ({ ...prev, foto: url }))}
                onUploadingChange={setUploadingPhoto}
                onError={(msg) => setError(msg)}
              />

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
                  disabled={submitting || uploadingPhoto}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer disabled:opacity-50"
                >
                  {uploadingPhoto
                    ? "Uploading Photo..."
                    : submitting
                      ? "Saving..."
                      : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
