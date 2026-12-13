"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BackendEvent, eventService } from "@/lib/event";
import { EventTicket, eventTicketService } from "@/lib/eventTicket";
import { TicketCategory, ticketCategoryService } from "@/lib/ticketCategory";
import { VenueArea, venueService } from "@/lib/venue";
import TableActionMenu from "../common/TableActionMenu";

interface EventTicketsPageProps {
  eventId: number;
  embedded?: boolean;
  refreshKey?: number;
  externalEvent?: BackendEvent | null;
  externalTickets?: EventTicket[];
  externalLoading?: boolean;
  onDataChanged?: () => Promise<void> | void;
  onAssignVenue?: () => void;
}

interface TicketFormState {
  kategori_id: string;
  venue_area_id: string;
  harga: string;
  kuota: string;
}

const EMPTY_FORM: TicketFormState = {
  kategori_id: "",
  venue_area_id: "",
  harga: "",
  kuota: "",
};

function formatRupiah(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

export default function EventTicketsPage({
  eventId,
  embedded = false,
  refreshKey = 0,
  externalEvent,
  externalTickets,
  externalLoading,
  onDataChanged,
  onAssignVenue,
}: EventTicketsPageProps) {
  const isManagedExternally = embedded && externalEvent !== undefined;
  const [internalEvent, setInternalEvent] = useState<BackendEvent | null>(null);
  const [internalTickets, setInternalTickets] = useState<EventTicket[]>([]);
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [areas, setAreas] = useState<VenueArea[]>([]);
  const [internalLoading, setInternalLoading] = useState(true);
  const [loadingLookups, setLoadingLookups] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const event = isManagedExternally ? (externalEvent ?? null) : internalEvent;
  const tickets = useMemo(
    () => (isManagedExternally ? (externalTickets ?? []) : internalTickets),
    [isManagedExternally, externalTickets, internalTickets]
  );
  const loading = isManagedExternally
    ? Boolean(externalLoading)
    : internalLoading;
  const externalVenueId = externalEvent?.venue_id ?? null;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingTicket, setViewingTicket] = useState<EventTicket | null>(null);
  const [editingTicket, setEditingTicket] = useState<EventTicket | null>(null);
  const [form, setForm] = useState<TicketFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [togglingSales, setTogglingSales] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      if (isManagedExternally) {
        setError(null);
        const [catList, areaList] = await Promise.all([
          ticketCategoryService.getAll({ throwOnError: true }),
          externalVenueId
            ? venueService.getAreas(externalVenueId, { throwOnError: true })
            : Promise.resolve([]),
        ]);
        setCategories(catList);
        setAreas(areaList);
        await onDataChanged?.();
        return;
      }

      setInternalLoading(true);
      setError(null);
      const [ev, ticketList, catList] = await Promise.all([
        eventService.getById(eventId, {
          authenticated: true,
          forceRefresh: true,
        }),
        eventTicketService.getByEventId(eventId, {
          authenticated: true,
          throwOnError: true,
          forceRefresh: true,
        }),
        ticketCategoryService.getAll({ throwOnError: true }),
      ]);

      setInternalEvent(ev);
      setInternalTickets(ticketList);
      setCategories(catList);

      if (ev?.venue_id) {
        const areaList = await venueService.getAreas(ev.venue_id, {
          throwOnError: true,
        });
        setAreas(areaList);
      } else {
        setAreas([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load event tickets"
      );
    } finally {
      setInternalLoading(false);
      setLoadingLookups(false);
    }
  }, [eventId, externalVenueId, isManagedExternally, onDataChanged]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (isManagedExternally) {
          const [cachedCats, cachedAreas] = await Promise.all([
            Promise.resolve(ticketCategoryService.getCached()),
            Promise.resolve(
              externalVenueId
                ? venueService.getCachedAreas(externalVenueId)
                : []
            ),
          ]);
          if (cancelled) return;
          if (cachedCats) setCategories(cachedCats);
          if (cachedAreas) setAreas(cachedAreas);

          const [catList, areaList] = await Promise.all([
            ticketCategoryService.getAll({ throwOnError: true }),
            externalVenueId
              ? venueService.getAreas(externalVenueId, { throwOnError: true })
              : Promise.resolve([]),
          ]);
          if (!cancelled) {
            setCategories(catList);
            setAreas(areaList);
            setError(null);
          }
          return;
        }

        const [cachedEv, cachedTickets, cachedCats] = await Promise.all([
          Promise.resolve(
            eventService.getCachedById(eventId, { authenticated: true })
          ),
          Promise.resolve(
            eventTicketService.getCachedByEventId(eventId, {
              authenticated: true,
            })
          ),
          Promise.resolve(ticketCategoryService.getCached()),
        ]);

        if (cancelled) return;
        if (cachedEv) {
          setInternalEvent(cachedEv);
          setInternalLoading(false);
          if (cachedEv.venue_id) {
            const cachedAreas = venueService.getCachedAreas(cachedEv.venue_id);
            if (cachedAreas) setAreas(cachedAreas);
          }
        }
        if (cachedTickets) {
          setInternalTickets(cachedTickets);
        }
        if (cachedCats) {
          setCategories(cachedCats);
        }

        const areaLookupVenueId = cachedEv?.venue_id;
        const [ev, ticketList, catList, initialAreas] = await Promise.all([
          eventService.getById(eventId, { authenticated: true }),
          eventTicketService.getByEventId(eventId, {
            authenticated: true,
            throwOnError: true,
          }),
          ticketCategoryService.getAll({ throwOnError: true }),
          areaLookupVenueId
            ? venueService.getAreas(areaLookupVenueId, { throwOnError: true })
            : Promise.resolve(null),
        ]);

        let areaList: VenueArea[] = initialAreas || [];
        if (ev?.venue_id && ev.venue_id !== areaLookupVenueId) {
          areaList = await venueService.getAreas(ev.venue_id, {
            throwOnError: true,
          });
        } else if (!ev?.venue_id) {
          areaList = [];
        }

        if (!cancelled) {
          setInternalEvent(ev);
          setInternalTickets(ticketList);
          setCategories(catList);
          setAreas(areaList);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load event tickets"
          );
        }
      } finally {
        if (!cancelled) {
          setInternalLoading(false);
          setLoadingLookups(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [eventId, refreshKey, isManagedExternally, externalVenueId]);

  const usedCategoryIds = useMemo(
    () =>
      new Set(
        tickets
          .filter((t) => !editingTicket || t.id !== editingTicket.id)
          .map((t) => t.kategori_id)
      ),
    [tickets, editingTicket]
  );

  const usedAreaIds = useMemo(
    () =>
      new Set(
        tickets
          .filter((t) => !editingTicket || t.id !== editingTicket.id)
          .map((t) => t.venue_area_id)
      ),
    [tickets, editingTicket]
  );

  const selectedAreaObj = useMemo(
    () => areas.find((a) => String(a.id) === form.venue_area_id) || null,
    [areas, form.venue_area_id]
  );

  const openCreateModal = () => {
    setEditingTicket(null);
    const availableCat = categories.find((c) => !usedCategoryIds.has(c.id));
    const availableArea = areas.find((a) => !usedAreaIds.has(a.id));

    setForm({
      kategori_id: availableCat ? String(availableCat.id) : "",
      venue_area_id: availableArea ? String(availableArea.id) : "",
      harga: "",
      kuota: availableArea ? String(availableArea.kapasitas) : "",
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEditModal = (ticket: EventTicket) => {
    setEditingTicket(ticket);
    setForm({
      kategori_id: String(ticket.kategori_id),
      venue_area_id: String(ticket.venue_area_id),
      harga: String(ticket.harga),
      kuota: String(ticket.kuota),
    });
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const kategoriId = Number(form.kategori_id);
    const venueAreaId = Number(form.venue_area_id);
    const harga = Number(form.harga);
    const kuota = Number(form.kuota);

    if (!kategoriId || kategoriId <= 0) {
      setError("Please select a ticket category.");
      return;
    }
    if (!venueAreaId || venueAreaId <= 0) {
      setError("Please select a venue area.");
      return;
    }
    if (!Number.isInteger(harga) || harga < 0) {
      setError("Price must be a non-negative whole number.");
      return;
    }
    if (!Number.isInteger(kuota) || kuota < 0) {
      setError("Quota must be a non-negative whole number.");
      return;
    }
    if (selectedAreaObj && kuota > selectedAreaObj.kapasitas) {
      setError(
        `Quota cannot exceed the selected area's capacity (${selectedAreaObj.kapasitas}).`
      );
      return;
    }
    if (editingTicket && kuota < editingTicket.terjual) {
      setError(
        `Quota cannot be less than tickets already sold (${editingTicket.terjual}).`
      );
      return;
    }

    try {
      setSubmitting(true);
      if (editingTicket) {
        const res = await eventTicketService.update(editingTicket.id, {
          kategori_id: kategoriId,
          ...(editingTicket.terjual === 0 ? { venue_area_id: venueAreaId } : {}),
          harga,
          kuota,
        });
        setSuccess(res.message || "Event ticket updated successfully");
      } else {
        const res = await eventTicketService.create(eventId, {
          kategori_id: kategoriId,
          venue_area_id: venueAreaId,
          harga,
          kuota,
        });
        setSuccess(res.message || "Event ticket added successfully");
      }
      setIsModalOpen(false);
      await loadData();
      if (!isManagedExternally) {
        await onDataChanged?.();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save event ticket"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSales = async () => {
    if (!event) return;
    setError(null);
    setSuccess(null);

    try {
      setTogglingSales(true);
      const nextOpen = !event.penjualan_dibuka;
      await eventService.update(event.id, { penjualan_dibuka: nextOpen });
      setSuccess(
        `Ticket sales are now ${nextOpen ? "Open" : "Closed"} for this event.`
      );
      await loadData();
      if (!isManagedExternally) {
        await onDataChanged?.();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update ticket sales status"
      );
    } finally {
      setTogglingSales(false);
    }
  };

  const handleDelete = async (ticket: EventTicket) => {
    const label = ticket.kategori?.nama_kategori || `Ticket #${ticket.id}`;
    if (!window.confirm(`Delete event ticket "${label}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      setDeletingId(ticket.id);
      const res = await eventTicketService.delete(ticket.id);
      setSuccess(res.message || "Event ticket deleted successfully");
      await loadData();
      if (!isManagedExternally) {
        await onDataChanged?.();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete event ticket"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const hasVenue = Boolean(event?.venue_id && event.venue_id > 0);

  return (
    <div className={embedded ? "space-y-4" : "space-y-5"}>
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <Link
              href="/dashboard/events"
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D63E8] transition mb-2"
            >
              <span>←</span>
              <span>Back to Events</span>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              {event ? `Tickets — ${event.nama_konser}` : "Event Tickets"}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {event?.venue?.nama
                ? `Venue: ${event.venue.nama}${
                    event.venue.kota ? `, ${event.venue.kota}` : ""
                  }`
                : "Assign ticket categories, venue areas, pricing, and quotas for this event."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {event && (
              <button
                type="button"
                disabled={togglingSales}
                onClick={handleToggleSales}
                className={`inline-flex items-center justify-center px-3.5 py-2 rounded-md border text-sm font-medium transition cursor-pointer disabled:opacity-50 ${
                  event.penjualan_dibuka
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                }`}
              >
                {togglingSales
                  ? "Updating..."
                  : event.penjualan_dibuka
                    ? "Ticket Sales: Open"
                    : "Ticket Sales: Closed — Click to Open"}
              </button>
            )}
            <button
              type="button"
              disabled={!hasVenue || areas.length === 0 || categories.length === 0}
              onClick={openCreateModal}
              className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Add Event Ticket
            </button>
          </div>
        </div>
      )}

      {!loading && event && !hasVenue && (
        <div
          className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            embedded ? "mx-5 mt-4" : ""
          }`}
        >
          <span>
            This event does not have a venue assigned yet. Edit the event to
            assign a venue first before creating ticket tiers.
          </span>
          {onAssignVenue ? (
            <button
              type="button"
              onClick={onAssignVenue}
              className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 text-center transition cursor-pointer"
            >
              Assign Venue
            </button>
          ) : (
            <Link
              href="/dashboard/events"
              className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 text-center transition"
            >
              Assign Venue on Events
            </Link>
          )}
        </div>
      )}

      {!loading && !loadingLookups && hasVenue && areas.length === 0 && (
        <div
          className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            embedded ? "mx-5 mt-4" : ""
          }`}
        >
          <span>
            The assigned venue has no venue areas yet. Please add at least one
            area to the venue first.
          </span>
          <Link
            href={`/dashboard/venues/${event?.venue_id}`}
            className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 text-center transition"
          >
            Manage Venue Areas
          </Link>
        </div>
      )}

      {error && (
        <div
          className={`rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 ${
            embedded ? "mx-5 mt-4" : ""
          }`}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          className={`rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 ${
            embedded ? "mx-5 mt-4" : ""
          }`}
        >
          {success}
        </div>
      )}

      <div
        className={
          embedded
            ? "overflow-hidden"
            : "bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden"
        }
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-slate-800">Ticket Tiers</h2>
            <span className="text-xs text-slate-500 font-medium">
              ({tickets.length} tiers)
            </span>
          </div>
          {embedded && (
            <button
              type="button"
              disabled={!hasVenue || areas.length === 0 || categories.length === 0}
              onClick={openCreateModal}
              className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Add Event Ticket
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Ticket Category</th>
                <th className="py-3 px-4">Venue Area</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Quota / Sold</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading event tickets...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No ticket tiers created for this event yet.
                  </td>
                </tr>
              ) : (
                tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                      #{ticket.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {ticket.kategori?.nama_kategori ||
                          `Category #${ticket.kategori_id}`}
                      </div>
                      {ticket.kategori?.deskripsi && (
                        <div className="text-xs text-slate-400 truncate max-w-xs">
                          {ticket.kategori.deskripsi}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">
                        {ticket.venue_area?.nama_area ||
                          `Area #${ticket.venue_area_id}`}
                      </div>
                      {ticket.venue_area && (
                        <div className="text-xs text-slate-400 capitalize">
                          {ticket.venue_area.tipe} (max{" "}
                          {ticket.venue_area.kapasitas})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#1D63E8]">
                      {formatRupiah(ticket.harga)}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      <span className="font-semibold">
                        {ticket.kuota.toLocaleString("en-US")}
                      </span>
                      <span className="text-xs text-slate-400 ml-1.5">
                        ({ticket.terjual} sold)
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <TableActionMenu
                        label={`Actions for ticket #${ticket.id}`}
                        disabled={deletingId === ticket.id}
                        onView={() => setViewingTicket(ticket)}
                        onEdit={() => openEditModal(ticket)}
                        onDelete={() => handleDelete(ticket)}
                        deleteDisabled={ticket.terjual > 0}
                        deleteDisabledTitle="Cannot delete a ticket tier that already has sales"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Ticket Modal */}
      {viewingTicket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Ticket Tier Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingTicket(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Ticket Category
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingTicket.kategori?.nama_kategori ||
                    `#${viewingTicket.kategori_id}`}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Venue Area
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingTicket.venue_area?.nama_area ||
                    `#${viewingTicket.venue_area_id}`}{" "}
                  {viewingTicket.venue_area?.tipe
                    ? `(${viewingTicket.venue_area.tipe})`
                    : ""}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Price
                  </p>
                  <p className="font-bold text-[#1D63E8] mt-0.5">
                    {formatRupiah(viewingTicket.harga)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Quota
                  </p>
                  <p className="text-slate-800 mt-0.5">{viewingTicket.kuota}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Sold
                  </p>
                  <p className="text-slate-800 mt-0.5">
                    {viewingTicket.terjual}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingTicket(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingTicket;
                    setViewingTicket(null);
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

      {/* Add/Edit Ticket Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingTicket ? "Edit Event Ticket" : "Add Event Ticket"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ticket Category <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.kategori_id}
                  onChange={(e) =>
                    setForm({ ...form, kategori_id: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
                >
                  <option value="">-- Select Ticket Category --</option>
                  {categories.map((cat) => {
                    const alreadyUsed = usedCategoryIds.has(cat.id);
                    return (
                      <option
                        key={cat.id}
                        value={cat.id}
                        disabled={alreadyUsed}
                      >
                        {cat.nama_kategori}
                        {alreadyUsed ? " (Already used)" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Venue Area <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  disabled={Boolean(editingTicket && editingTicket.terjual > 0)}
                  value={form.venue_area_id}
                  onChange={(e) =>
                    setForm({ ...form, venue_area_id: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white disabled:bg-slate-50"
                >
                  <option value="">-- Select Venue Area --</option>
                  {areas.map((area) => {
                    const alreadyUsed = usedAreaIds.has(area.id);
                    return (
                      <option
                        key={area.id}
                        value={area.id}
                        disabled={alreadyUsed}
                      >
                        {area.nama_area} ({area.tipe}, cap: {area.kapasitas})
                        {alreadyUsed ? " (Already used)" : ""}
                      </option>
                    );
                  })}
                </select>
                {editingTicket && editingTicket.terjual > 0 && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    Venue area cannot be changed after tickets have been sold.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (IDR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.harga}
                    onChange={(e) =>
                      setForm({ ...form, harga: e.target.value })
                    }
                    placeholder="150000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quota <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={editingTicket ? editingTicket.terjual : 0}
                    max={selectedAreaObj?.kapasitas}
                    required
                    value={form.kuota}
                    onChange={(e) =>
                      setForm({ ...form, kuota: e.target.value })
                    }
                    placeholder="100"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                  {selectedAreaObj && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Max area capacity: {selectedAreaObj.kapasitas}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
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
