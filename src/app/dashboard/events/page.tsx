"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService, User } from "@/lib/auth";
import { BackendEvent, eventService } from "@/lib/event";
import { categoryService, EventCategory } from "@/lib/category";
import { Singer, singerService } from "@/lib/singer";
import { Band, bandService } from "@/lib/band";
import { Venue, venueService } from "@/lib/venue";
import TableActionMenu from "@/app/components/dashboard/common/TableActionMenu";
import EventFormModal, {
  EVENT_STATUSES,
  statusBadgeClass,
} from "@/app/components/dashboard/events/EventFormModal";

export default function DashboardEventsPage() {
  const router = useRouter();
  const [events, setEvents] = useState<BackendEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [singers, setSingers] = useState<Singer[]>([]);
  const [bands, setBands] = useState<Band[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionEventLink, setActionEventLink] = useState<{
    id: number;
    title: string;
    hasWarning: boolean;
  } | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<BackendEvent | null>(null);
  const [togglingSalesId, setTogglingSalesId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [evList, catList, singerList, bandList, venueList] =
        await Promise.all([
          eventService.getOrganizerEvents(statusFilter || undefined, {
            throwOnError: true,
          }),
          categoryService.getAll(),
          singerService.getAll(),
          bandService.getAll(),
          venueService.getAll(),
        ]);
      setEvents(evList);
      setCategories(catList);
      setSingers(singerList);
      setBands(bandList);
      setVenues(venueList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [cachedEvents, cachedUser] = await Promise.all([
        Promise.resolve(
          eventService.getCachedOrganizerEvents(statusFilter || undefined)
        ),
        Promise.resolve(authService.getUser()),
      ]);

      if (cancelled) return;
      if (cachedUser) {
        setCurrentUser(cachedUser);
      }
      if (cachedEvents) {
        setEvents(cachedEvents);
        setLoading(false);
      }

      try {
        const [evList, catList, singerList, bandList, venueList, profileRes] =
          await Promise.all([
            eventService.getOrganizerEvents(statusFilter || undefined, {
              throwOnError: true,
            }),
            categoryService.getAll(),
            singerService.getAll(),
            bandService.getAll(),
            venueService.getAll(),
            authService.getProfile().catch(() => null),
          ]);
        if (!cancelled) {
          setEvents(evList);
          setCategories(catList);
          setSingers(singerList);
          setBands(bandList);
          setVenues(venueList);
          setCurrentUser(profileRes?.user ?? authService.getUser());
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load events"
          );
          setCurrentUser(authService.getUser());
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
    setError(null);
    setSuccess(null);
    setActionEventLink(null);
    setIsModalOpen(true);
  };

  const openEditModal = (evt: BackendEvent) => {
    setEditingEvent(evt);
    setError(null);
    setSuccess(null);
    setActionEventLink(null);
    setIsModalOpen(true);
  };

  const handleToggleTicketSales = async (evt: BackendEvent) => {
    setError(null);
    setSuccess(null);
    try {
      setTogglingSalesId(evt.id);
      const nextOpen = !evt.penjualan_dibuka;
      await eventService.update(evt.id, { penjualan_dibuka: nextOpen });
      setSuccess(
        `Ticket sales for "${evt.nama_konser}" are now ${
          nextOpen ? "Open" : "Closed"
        }.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update ticket sales status"
      );
    } finally {
      setTogglingSalesId(null);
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
          Add Event
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          {actionEventLink?.hasWarning && (
            <Link
              href={`/dashboard/events/${actionEventLink.id}/tickets`}
              className="px-3 py-1 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition shrink-0"
            >
              Complete Tickets for {actionEventLink.title} →
            </Link>
          )}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 flex flex-wrap items-center justify-between gap-2">
          <span>{success}</span>
          {actionEventLink && !actionEventLink.hasWarning && (
            <Link
              href={`/dashboard/events/${actionEventLink.id}/tickets`}
              className="px-3 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition shrink-0"
            >
              Manage Tickets →
            </Link>
          )}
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
                <th className="py-3 px-4">Tickets</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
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
                        <Link
                          href={`/dashboard/events/${evt.id}`}
                          className="w-14 h-9 rounded-md bg-slate-100 border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center text-slate-300 hover:border-[#1D63E8]/50 transition"
                        >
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
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/events/${evt.id}`}
                            className="font-semibold text-slate-900 hover:text-[#1D63E8] truncate max-w-[240px] block transition"
                          >
                            {evt.nama_konser}
                          </Link>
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
                      <button
                        type="button"
                        disabled={togglingSalesId === evt.id}
                        onClick={() => handleToggleTicketSales(evt)}
                        title="Click to toggle Ticket Sales Open / Closed"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                          evt.penjualan_dibuka
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                        }`}
                      >
                        {togglingSalesId === evt.id
                          ? "Updating..."
                          : evt.penjualan_dibuka
                            ? "Open"
                            : "Closed"}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/dashboard/events/${evt.id}/tickets`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EEF4FF] text-[#1D63E8] hover:bg-blue-100 text-xs font-semibold transition whitespace-nowrap"
                        >
                          Manage Tickets
                        </Link>
                        {!["draft", "cancelled"].includes(
                          (evt.status || "").trim().toLowerCase()
                        ) && (
                          <Link
                            href={`/dashboard/check-in?eventId=${evt.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold transition whitespace-nowrap"
                          >
                            Check-In
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ${evt.nama_konser}`}
                        disabled={deletingId === evt.id}
                        onView={() => router.push(`/dashboard/events/${evt.id}`)}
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

      {isModalOpen && (
        <EventFormModal
          editingEvent={editingEvent}
          categories={categories}
          singers={singers}
          bands={bands}
          venues={venues}
          isGlobalAdmin={authService.isGlobalAdmin(currentUser)}
          onClose={() => setIsModalOpen(false)}
          onSaved={async (msg, savedEvent, warningMessage) => {
            setSuccess(msg);
            if (warningMessage) {
              setError(warningMessage);
            } else {
              setError(null);
            }
            if (!editingEvent && savedEvent?.id) {
              setActionEventLink({
                id: savedEvent.id,
                title: savedEvent.nama_konser,
                hasWarning: Boolean(warningMessage),
              });
            } else {
              setActionEventLink(null);
            }
            await loadData();
          }}
        />
      )}
    </div>
  );
}
