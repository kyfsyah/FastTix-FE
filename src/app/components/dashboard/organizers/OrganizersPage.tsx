"use client";

import React, { useMemo, useState } from "react";
import TableActionMenu from "../common/TableActionMenu";

export interface OrganizerRow {
  id: number;
  nama_organizer: string;
  slug: string;
  email: string;
  no_hp?: string | null;
  alamat?: string | null;
  logo?: string | null;
  status: "pending" | "active" | "suspended" | string;
  members_count?: number;
}

const ORGANIZER_STATUSES = ["pending", "active", "suspended"] as const;

function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case "active":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "suspended":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

export default function OrganizersPage() {
  const [organizers] = useState<OrganizerRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewingOrganizer, setViewingOrganizer] = useState<OrganizerRow | null>(
    null
  );

  const filteredOrganizers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return organizers.filter((org) => {
      const matchesStatus =
        !statusFilter ||
        org.status.toLowerCase() === statusFilter.toLowerCase();
      const matchesQuery =
        !q ||
        org.nama_organizer.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        org.email.toLowerCase().includes(q) ||
        (org.alamat || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [organizers, search, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organizers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage event organizers, approval statuses, and organization
            members.
          </p>
        </div>

        <button
          type="button"
          disabled
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] text-white text-sm font-medium opacity-50 cursor-not-allowed"
        >
          + Add Organizer
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search organizer name, slug, email, or address..."
              className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
            >
              <option value="">All Statuses</option>
              {ORGANIZER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredOrganizers.length} organizers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Organizer</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4">Members</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No organizers found.
                  </td>
                </tr>
              ) : (
                filteredOrganizers.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{org.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {org.nama_organizer}
                      </div>
                      <div className="text-xs font-mono text-slate-400">
                        {org.slug}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-700">{org.email}</div>
                      {org.no_hp && (
                        <div className="text-xs text-slate-400">{org.no_hp}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {org.alamat || "-"}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {org.members_count ?? 0}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
                          org.status
                        )}`}
                      >
                        {org.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${org.nama_organizer}`}
                        onView={() => setViewingOrganizer(org)}
                        editDisabled
                        editDisabledTitle="Organizer API not connected yet"
                        deleteDisabled
                        deleteDisabledTitle="Organizer API not connected yet"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
            <div className="p-5 space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Name
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingOrganizer.nama_organizer}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Slug
                  </p>
                  <p className="font-mono text-xs text-slate-700 mt-0.5">
                    {viewingOrganizer.slug}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Status
                  </p>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
                      viewingOrganizer.status
                    )}`}
                  >
                    {viewingOrganizer.status}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Contact
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingOrganizer.email}
                </p>
                {viewingOrganizer.no_hp && (
                  <p className="text-xs text-slate-500">
                    {viewingOrganizer.no_hp}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Address
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingOrganizer.alamat || "-"}
                </p>
              </div>
              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingOrganizer(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
