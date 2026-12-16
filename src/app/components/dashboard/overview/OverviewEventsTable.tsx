"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BackendEvent } from "@/lib/event";
import TableActionMenu from "../common/TableActionMenu";
import { EVENT_STATUSES, statusBadgeClass } from "../events/EventFormModal";
import {
  EventTicketSummary,
  OverviewEventSort,
  formatCompactRupiah,
  formatEventDate,
  formatRupiah,
} from "./dashboardOverviewUtils";

interface OverviewEventsTableProps {
  events: BackendEvent[];
  ticketSummaries: Record<number, EventTicketSummary>;
  isAdmin: boolean;
  loading?: boolean;
  loadingTickets?: boolean;
  deletingId?: number | null;
  onEditEvent: (event: BackendEvent) => void;
  onDeleteEvent: (event: BackendEvent) => void;
}

const PAGE_SIZE = 8;

export function OverviewEventsTable({
  events,
  ticketSummaries,
  isAdmin,
  loading = false,
  loadingTickets = false,
  deletingId = null,
  onEditEvent,
  onDeleteEvent,
}: OverviewEventsTableProps) {
  const [search, setSearch] = useState("");
  const [filterBy, setFilterBy] = useState("all");
  const [sortBy, setSortBy] = useState<OverviewEventSort>("soonest");
  const [page, setPage] = useState(1);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = events.filter((ev) => {
      if (filterBy === "sales_open" && !ev.penjualan_dibuka) return false;
      if (filterBy === "sales_closed" && ev.penjualan_dibuka) return false;
      if (
        filterBy !== "all" &&
        filterBy !== "sales_open" &&
        filterBy !== "sales_closed" &&
        ev.status.toLowerCase() !== filterBy
      ) {
        return false;
      }

      if (!q) return true;
      const venueText = `${ev.venue?.nama || ""} ${ev.venue?.kota || ""}`.toLowerCase();
      const orgText = (ev.organizer?.nama_organizer || "").toLowerCase();
      const catText = (ev.category?.nama_kategori || "").toLowerCase();
      return (
        ev.nama_konser.toLowerCase().includes(q) ||
        venueText.includes(q) ||
        orgText.includes(q) ||
        catText.includes(q)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      const sumA = ticketSummaries[a.id] || {
        quota: 0,
        sold: 0,
        revenue: 0,
        tierCount: 0,
      };
      const sumB = ticketSummaries[b.id] || {
        quota: 0,
        sold: 0,
        revenue: 0,
        tierCount: 0,
      };

      if (sortBy === "most_sold") {
        if (sumB.sold !== sumA.sold) return sumB.sold - sumA.sold;
        return sumB.revenue - sumA.revenue;
      }

      if (sortBy === "highest_revenue") {
        if (sumB.revenue !== sumA.revenue) return sumB.revenue - sumA.revenue;
        return sumB.sold - sumA.sold;
      }

      if (sortBy === "latest_created") {
        const createdA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const createdB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return createdB - createdA;
      }

      // Default: soonest schedule
      const timeA = a.tanggal_mulai
        ? new Date(a.tanggal_mulai).getTime()
        : Number.MAX_SAFE_INTEGER;
      const timeB = b.tanggal_mulai
        ? new Date(b.tanggal_mulai).getTime()
        : Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });

    return sorted;
  }, [events, ticketSummaries, search, filterBy, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleRows = filteredAndSorted.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Toolbar Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[15px] font-semibold text-slate-900">
            Upcoming &amp; Recent Events
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
            {filteredAndSorted.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <svg
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search event or venue..."
              aria-label="Search events"
              className="w-full h-9 pl-8.5 pr-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/25 focus:border-[#1D63E8]"
            />
          </div>

          {/* Filter */}
          <select
            aria-label="Filter events by status or ticket sales"
            value={filterBy}
            onChange={(e) => {
              setFilterBy(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/25 focus:border-[#1D63E8] cursor-pointer"
          >
            <option value="all">Filter: All</option>
            {EVENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                Status: {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
            <option value="sales_open">Sales: Open</option>
            <option value="sales_closed">Sales: Closed</option>
          </select>

          {/* Sort */}
          <select
            aria-label="Sort events"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as OverviewEventSort);
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/25 focus:border-[#1D63E8] cursor-pointer"
          >
            <option value="soonest">Sort by: Soonest Date</option>
            <option value="most_sold">Sort by: Most Sold</option>
            <option value="highest_revenue">Sort by: Highest Revenue</option>
            <option value="latest_created">Sort by: Latest Created</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="py-3 px-4 w-12">No</th>
              <th className="py-3 px-4 min-w-[220px]">Event</th>
              <th className="py-3 px-4 min-w-[160px]">Venue</th>
              <th className="py-3 px-4 whitespace-nowrap">Schedule</th>
              <th className="py-3 px-4 min-w-[180px]">Ticket Sales</th>
              <th className="py-3 px-4">Sales</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-center w-20">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-5 rounded bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4 space-y-1.5">
                    <div className="h-4 w-44 rounded bg-slate-100" />
                    <div className="h-3 w-28 rounded bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-32 rounded bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-24 rounded bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-28 rounded bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-5 w-14 rounded-full bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-5 w-20 rounded-full bg-slate-100" />
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="h-6 w-6 mx-auto rounded bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="py-10 px-4 text-center text-xs text-slate-500"
                >
                  No events match the current filter.
                </td>
              </tr>
            ) : (
              visibleRows.map((ev, idx) => {
                const rowNumber = startIndex + idx + 1;
                const summary = ticketSummaries[ev.id];
                const sold = summary?.sold ?? 0;
                const quota = summary?.quota ?? 0;
                const revenue = summary?.revenue ?? 0;
                const ratio =
                  quota > 0 ? Math.min(100, Math.round((sold / quota) * 100)) : 0;

                return (
                  <tr
                    key={ev.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-400 tabular-nums">
                      {rowNumber}
                    </td>

                    <td className="py-3.5 px-4">
                      <Link
                        href={`/dashboard/events/${ev.id}`}
                        className="font-semibold text-slate-900 hover:text-[#1D63E8] transition block truncate max-w-[260px]"
                      >
                        {ev.nama_konser}
                      </Link>
                      <p className="text-xs text-slate-400 truncate max-w-[260px] mt-0.5">
                        {ev.category?.nama_kategori || "Uncategorized"}
                        {isAdmin && ev.organizer?.nama_organizer
                          ? ` • ${ev.organizer.nama_organizer}`
                          : ""}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {ev.venue?.nama ? (
                        <div>
                          <p className="font-medium text-slate-700 truncate max-w-[180px]">
                            {ev.venue.nama}
                          </p>
                          {ev.venue.kota && (
                            <p className="text-slate-400 truncate max-w-[180px]">
                              {ev.venue.kota}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {formatEventDate(ev.tanggal_mulai)}
                    </td>

                    <td className="py-3.5 px-4">
                      {loadingTickets && !summary ? (
                        <div className="h-3.5 w-24 rounded bg-slate-100 animate-pulse" />
                      ) : quota > 0 ? (
                        <div className="space-y-1 max-w-[175px]">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-semibold text-slate-800">
                              {sold.toLocaleString("en-US")} /{" "}
                              {quota.toLocaleString("en-US")}
                            </span>
                            <span
                              title={formatRupiah(revenue)}
                              className="text-[11px] font-medium text-slate-500"
                            >
                              {formatCompactRupiah(revenue)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#1D63E8]"
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <Link
                          href={`/dashboard/events/${ev.id}/tickets`}
                          className="text-xs font-medium text-[#1D63E8] hover:underline"
                        >
                          Configure tickets →
                        </Link>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          ev.penjualan_dibuka
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            ev.penjualan_dibuka ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {ev.penjualan_dibuka ? "Open" : "Closed"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${statusBadgeClass(
                          ev.status
                        )}`}
                      >
                        {ev.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${ev.nama_konser}`}
                        disabled={deletingId === ev.id}
                        viewHref={`/dashboard/events/${ev.id}`}
                        onEdit={() => onEditEvent(ev)}
                        onDelete={() => onDeleteEvent(ev)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer / Pagination */}
      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          {filteredAndSorted.length === 0 ? (
            <span>0 events shown</span>
          ) : (
            <span>
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {startIndex + 1}–{startIndex + visibleRows.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">
                {filteredAndSorted.length}
              </span>{" "}
              events
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Prev
              </button>
              <span className="px-1.5 font-medium text-slate-600 tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}

          <Link
            href="/dashboard/events"
            className="font-semibold text-[#1D63E8] hover:underline"
          >
            Manage all events →
          </Link>
        </div>
      </div>
    </section>
  );
}
