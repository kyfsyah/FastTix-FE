"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { organizerInvitationService } from "@/lib/organizerInvitation";
import { ManagedUser, userService } from "@/lib/user";
import TableActionMenu from "../common/TableActionMenu";

interface EditOrganizerFormState {
  nama: string;
  email: string;
  no_hp: string;
  password: string;
}

const EMPTY_EDIT_FORM: EditOrganizerFormState = {
  nama: "",
  email: "",
  no_hp: "",
  password: "",
};

export default function OrganizersPage() {
  const [organizers, setOrganizers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // View modal state
  const [viewingOrganizer, setViewingOrganizer] = useState<ManagedUser | null>(
    null
  );

  // Edit modal state
  const [editingOrganizer, setEditingOrganizer] = useState<ManagedUser | null>(
    null
  );
  const [editForm, setEditForm] =
    useState<EditOrganizerFormState>(EMPTY_EDIT_FORM);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Invite modal state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const loadOrganizers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await userService.getAll(
        { role: "organizer" },
        { throwOnError: true }
      );
      setOrganizers(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load organizer accounts"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await userService.getAll(
          { role: "organizer" },
          { throwOnError: true }
        );
        if (!cancelled) {
          setOrganizers(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load organizer accounts"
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

  const filteredOrganizers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return organizers;
    return organizers.filter(
      (org) =>
        org.nama.toLowerCase().includes(q) ||
        org.email.toLowerCase().includes(q) ||
        (org.no_hp || "").toLowerCase().includes(q)
    );
  }, [organizers, search]);

  const openInviteModal = () => {
    setInviteEmail("");
    setInviteError(null);
    setSuccessMessage(null);
    setIsInviteModalOpen(true);
  };

  const closeInviteModal = () => {
    if (sendingInvite) return;
    setIsInviteModalOpen(false);
    setInviteError(null);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);

    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setInviteError("Email address is required.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setInviteError("Please enter a valid email address.");
      return;
    }

    try {
      setSendingInvite(true);
      const res = await organizerInvitationService.sendInvitation(cleanEmail);
      setIsInviteModalOpen(false);
      setInviteEmail("");
      setSuccessMessage(
        res.message
          ? `${res.message} (${cleanEmail})`
          : `Organizer invitation sent to ${cleanEmail}.`
      );
    } catch (err) {
      setInviteError(
        err instanceof Error
          ? err.message
          : "Failed to send organizer invitation."
      );
    } finally {
      setSendingInvite(false);
    }
  };

  const openEditModal = (org: ManagedUser) => {
    setEditingOrganizer(org);
    setEditForm({
      nama: org.nama || "",
      email: org.email || "",
      no_hp: org.no_hp || "",
      password: "",
    });
    setEditError(null);
    setSuccessMessage(null);
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingOrganizer(null);
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrganizer) return;

    setEditError(null);

    const cleanName = editForm.nama.trim();
    const cleanEmail = editForm.email.trim().toLowerCase();
    const cleanPhone = editForm.no_hp.trim();

    if (!cleanName) {
      setEditError("Organizer name is required.");
      return;
    }
    if (!cleanEmail) {
      setEditError("Email address is required.");
      return;
    }
    if (editForm.password.length > 0 && editForm.password.length < 8) {
      setEditError("New password must be at least 8 characters.");
      return;
    }

    try {
      setSavingEdit(true);
      const res = await userService.update(editingOrganizer.id, {
        nama: cleanName,
        email: cleanEmail,
        no_hp: cleanPhone,
        ...(editForm.password ? { password: editForm.password } : {}),
      });
      setEditingOrganizer(null);
      setSuccessMessage(
        res.message || "Organizer account updated successfully."
      );
      await loadOrganizers();
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to update organizer."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (org: ManagedUser) => {
    if (
      !window.confirm(`Delete organizer account "${org.nama}" (${org.email})?`)
    ) {
      return;
    }

    setError(null);
    setSuccessMessage(null);

    try {
      setDeletingId(org.id);
      const res = await userService.delete(org.id);
      setSuccessMessage(res.message || "Organizer account deleted.");
      await loadOrganizers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete organizer account."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organizers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Invite new event organizers and manage registered organizer
            accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={openInviteModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
          <span>+ Invite Organizer</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 flex items-center justify-between gap-3">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 text-base leading-none cursor-pointer"
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search organizer name, email, or phone..."
            className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
          />
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredOrganizers.length} organizers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Organizer Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading organizers...
                  </td>
                </tr>
              ) : filteredOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No organizer accounts found.
                  </td>
                </tr>
              ) : (
                filteredOrganizers.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{org.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {org.nama}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{org.email}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {org.no_hp || "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize bg-amber-50 text-amber-700 border-amber-200">
                        {org.role || "organizer"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${org.nama}`}
                        disabled={deletingId === org.id}
                        onView={() => setViewingOrganizer(org)}
                        onEdit={() => openEditModal(org)}
                        onDelete={() => handleDelete(org)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Organizer Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#1D63E8] flex items-center justify-center">
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Invite Organizer
                </h2>
              </div>
              <button
                type="button"
                onClick={closeInviteModal}
                disabled={sendingInvite}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer disabled:opacity-50"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="p-5 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Send a one-time registration link valid for 24 hours. The
                recipient will use the link to create their own organizer
                profile and password.
              </p>

              {inviteError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {inviteError}
                </div>
              )}

              <div>
                <label
                  htmlFor="invite-organizer-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Organizer Email Address{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="invite-organizer-email"
                  type="email"
                  required
                  disabled={sendingInvite}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. contact@eventpartner.id"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1D63E8] focus:ring-2 focus:ring-[#1D63E8]/10 disabled:bg-slate-50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeInviteModal}
                  disabled={sendingInvite}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingInvite}
                  className="px-4 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {sendingInvite ? "Sending..." : "Send Invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Organizer Modal */}
      {viewingOrganizer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Organizer Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingOrganizer(null)}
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
                    #{viewingOrganizer.id}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Role
                  </p>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize bg-amber-50 text-amber-700 border-amber-200">
                    {viewingOrganizer.role || "organizer"}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Organizer Name
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingOrganizer.nama}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Email Address
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingOrganizer.email}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Phone Number
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingOrganizer.no_hp || "-"}
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingOrganizer(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingOrganizer;
                    setViewingOrganizer(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Organizer Modal */}
      {editingOrganizer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Edit Organizer Account
              </h2>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer disabled:opacity-50"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              {editError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organizer Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={savingEdit}
                  value={editForm.nama}
                  onChange={(e) =>
                    setEditForm({ ...editForm, nama: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  disabled={savingEdit}
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  disabled={savingEdit}
                  value={editForm.no_hp}
                  onChange={(e) =>
                    setEditForm({ ...editForm, no_hp: e.target.value })
                  }
                  placeholder="081234567890"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  minLength={8}
                  disabled={savingEdit}
                  value={editForm.password}
                  onChange={(e) =>
                    setEditForm({ ...editForm, password: e.target.value })
                  }
                  placeholder="Leave blank to keep current password"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] disabled:bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
