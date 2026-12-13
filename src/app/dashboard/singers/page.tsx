"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Singer, singerService } from "@/lib/singer";
import TableActionMenu from "@/app/components/dashboard/common/TableActionMenu";
import PhotoUploadField from "@/app/components/dashboard/common/PhotoUploadField";

interface SingerFormState {
  nama_penyanyi: string;
  nama_panggung: string;
  genre: string;
  tanggal_lahir: string;
  asal: string;
  deskripsi: string;
  foto: string;
}

const EMPTY_FORM: SingerFormState = {
  nama_penyanyi: "",
  nama_panggung: "",
  genre: "",
  tanggal_lahir: "",
  asal: "",
  deskripsi: "",
  foto: "",
};

export default function SingersPage() {
  const [items, setItems] = useState<Singer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<Singer | null>(null);
  const [editingItem, setEditingItem] = useState<Singer | null>(null);
  const [form, setForm] = useState<SingerFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await singerService.getAll({ throwOnError: true });
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load singers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await singerService.getAll({ throwOnError: true });
        if (!cancelled) {
          setItems(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load singers"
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

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.nama_penyanyi.toLowerCase().includes(q) ||
        (item.nama_panggung || "").toLowerCase().includes(q) ||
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

  const openEditModal = (item: Singer) => {
    setEditingItem(item);
    setUploadingPhoto(false);
    setForm({
      nama_penyanyi: item.nama_penyanyi || "",
      nama_panggung: item.nama_panggung || "",
      genre: item.genre || "",
      tanggal_lahir: item.tanggal_lahir ? item.tanggal_lahir.slice(0, 10) : "",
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

    const cleanName = form.nama_penyanyi.trim();
    if (!cleanName) {
      setError("Singer name is required");
      return;
    }
    if (uploadingPhoto) {
      setError("Please wait until photo upload finishes.");
      return;
    }

    const payload = {
      nama_penyanyi: cleanName,
      nama_panggung: form.nama_panggung.trim() || null,
      genre: form.genre.trim() || null,
      tanggal_lahir: form.tanggal_lahir.trim() || null,
      asal: form.asal.trim() || null,
      deskripsi: form.deskripsi.trim() || null,
      foto: form.foto.trim() || null,
    };

    try {
      setSubmitting(true);
      if (editingItem) {
        const res = await singerService.update(editingItem.id, payload);
        setSuccess(res.message || "Singer updated successfully");
      } else {
        const res = await singerService.create(payload);
        setSuccess(res.message || "Singer added successfully");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save singer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: Singer) => {
    if (!window.confirm(`Delete singer "${item.nama_penyanyi}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);
    try {
      setDeletingId(item.id);
      const res = await singerService.delete(item.id);
      setSuccess(res.message || "Singer deleted successfully");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete singer");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Singers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage solo singers and artist profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          + Add Singer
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
            placeholder="Search singer name, stage name, genre, or origin..."
            className="w-full sm:w-96 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
          />
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredItems.length} singers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Singer Name</th>
                <th className="py-3 px-4">Stage Name</th>
                <th className="py-3 px-4">Genre</th>
                <th className="py-3 px-4">Origin</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading singers...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No singers found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{item.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {item.nama_penyanyi}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.nama_panggung || "-"}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.genre || "-"}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.asal || "-"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${item.nama_penyanyi}`}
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
                Singer Details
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
                    alt={viewingItem.nama_penyanyi}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Singer Name
                  </p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {viewingItem.nama_penyanyi}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Stage Name
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.nama_panggung || "-"}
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
                    Origin
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.asal || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Date of Birth
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingItem.tanggal_lahir
                      ? viewingItem.tanggal_lahir.slice(0, 10)
                      : "-"}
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
                {editingItem ? "Edit Singer" : "Add Singer"}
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
                    Singer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nama_penyanyi}
                    onChange={(e) =>
                      setForm({ ...form, nama_penyanyi: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stage Name
                  </label>
                  <input
                    type="text"
                    value={form.nama_panggung}
                    onChange={(e) =>
                      setForm({ ...form, nama_panggung: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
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
                    placeholder="Pop / Jazz"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={form.tanggal_lahir}
                    onChange={(e) =>
                      setForm({ ...form, tanggal_lahir: e.target.value })
                    }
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
                    placeholder="Jakarta"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <PhotoUploadField
                label="Singer Photo"
                value={form.foto}
                target="singer-photo"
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
