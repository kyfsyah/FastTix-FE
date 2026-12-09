"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { categoryService, EventCategory } from "@/lib/category";
import TableActionMenu from "@/app/components/dashboard/common/TableActionMenu";

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function EventCategoriesPage() {
  const [items, setItems] = useState<EventCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<EventCategory | null>(null);
  const [editingItem, setEditingItem] = useState<EventCategory | null>(null);
  const [namaKategori, setNamaKategori] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [deskripsi, setDeskripsi] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await categoryService.getAll({ throwOnError: true });
      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load event categories"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await categoryService.getAll({ throwOnError: true });
        if (!cancelled) {
          setItems(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load event categories"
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
        item.nama_kategori.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.deskripsi || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreateModal = () => {
    setEditingItem(null);
    setNamaKategori("");
    setSlug("");
    setSlugTouched(false);
    setDeskripsi("");
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: EventCategory) => {
    setEditingItem(item);
    setNamaKategori(item.nama_kategori);
    setSlug(item.slug);
    setSlugTouched(true);
    setDeskripsi(item.deskripsi || "");
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setNamaKategori(val);
    if (!slugTouched) {
      setSlug(toSlug(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanName = namaKategori.trim();
    const cleanSlug = toSlug(slug);
    if (!cleanName || !cleanSlug) {
      setError("Category name and slug are required");
      return;
    }

    try {
      setSubmitting(true);
      if (editingItem) {
        const res = await categoryService.update(editingItem.id, {
          nama_kategori: cleanName,
          slug: cleanSlug,
          deskripsi: deskripsi.trim(),
        });
        setSuccess(res.message || "Event category updated successfully");
      } else {
        const res = await categoryService.create({
          nama_kategori: cleanName,
          slug: cleanSlug,
          deskripsi: deskripsi.trim(),
        });
        setSuccess(res.message || "Event category created successfully");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save event category"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: EventCategory) => {
    if (!window.confirm(`Delete event category "${item.nama_kategori}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);
    try {
      setDeletingId(item.id);
      const res = await categoryService.delete(item.id);
      setSuccess(res.message || "Event category deleted successfully");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete event category"
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Event Categories
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Organize and manage event categories for FastTix.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          + Add Event Category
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
            placeholder="Search name, slug, or description..."
            className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
          />
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredItems.length} categories
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Loading event categories...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No event categories found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{item.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {item.nama_kategori}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {item.slug}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.deskripsi || (
                        <span className="text-slate-400 italic">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${item.nama_kategori}`}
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
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Event Category Details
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
            <div className="p-5 space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    ID
                  </p>
                  <p className="font-mono text-slate-900 mt-0.5">
                    #{viewingItem.id}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Slug
                  </p>
                  <p className="font-mono text-xs text-slate-700 mt-1">
                    {viewingItem.slug}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Category Name
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingItem.nama_kategori}
                </p>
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
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingItem ? "Edit Event Category" : "Add Event Category"}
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
                  Category Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={namaKategori}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Music, Theater, Sports"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Slug <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="music"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Short description of this event category (optional)"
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
