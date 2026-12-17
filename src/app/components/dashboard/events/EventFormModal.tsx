"use client";

import React, { useState } from "react";
import { BackendEvent, EventPayload, eventService } from "@/lib/event";
import { eventTicketService } from "@/lib/eventTicket";
import { refundService } from "@/lib/refund";
import { EventCategory } from "@/lib/category";
import { Singer } from "@/lib/singer";
import { Band } from "@/lib/band";
import { TicketCategory, ticketCategoryService } from "@/lib/ticketCategory";
import {
  findInternalRegularCategory,
  findPreferredVenueAreaForCategory,
  getCatVenueAreaOptions,
  getNonRegularTicketCategories,
} from "@/lib/ticketDisplay";
import { Venue, VenueArea, venueService } from "@/lib/venue";
import PhotoUploadField from "../common/PhotoUploadField";

export const EVENT_STATUSES = [
  "draft",
  "upcoming",
  "ongoing",
  "completed",
  "cancelled",
] as const;

export function statusBadgeClass(status: string): string {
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

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getTodayStartDatetimeLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}T00:00`;
}

function buildInitialForm(
  editingEvent: BackendEvent | null,
  categories: EventCategory[]
): EventFormState {
  if (!editingEvent) {
    return {
      nama_konser: "",
      category_id: categories[0] ? String(categories[0].id) : "",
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
  }

  const singerIds = (editingEvent.performers || [])
    .map((p) => p.singer_id ?? p.singer?.id)
    .filter((id): id is number => typeof id === "number" && id > 0);
  const bandIds = (editingEvent.performers || [])
    .map((p) => p.band_id ?? p.band?.id)
    .filter((id): id is number => typeof id === "number" && id > 0);

  return {
    nama_konser: editingEvent.nama_konser || "",
    category_id: editingEvent.category_id ? String(editingEvent.category_id) : "",
    tanggal_mulai: toDatetimeLocalValue(editingEvent.tanggal_mulai),
    tanggal_selesai: toDatetimeLocalValue(editingEvent.tanggal_selesai),
    status: editingEvent.status || "draft",
    penjualan_dibuka: Boolean(editingEvent.penjualan_dibuka),
    venue_id: editingEvent.venue_id ? String(editingEvent.venue_id) : "",
    organizer_id: editingEvent.organizer_id
      ? String(editingEvent.organizer_id)
      : "",
    foto: editingEvent.foto || "",
    deskripsi: editingEvent.deskripsi || "",
    singerIds,
    bandIds,
  };
}

interface TicketDraftEntry {
  enabled: boolean;
  venueAreaId: string;
  harga: string;
  kuota: string;
}

interface SelectableEventTierOption {
  key: string;
  label: string;
  isSplitRegular: boolean;
  kategoriId: number | null;
  kategoriNama: string;
  fixedArea: VenueArea | null;
}

interface EventFormModalProps {
  editingEvent: BackendEvent | null;
  categories: EventCategory[];
  singers: Singer[];
  bands: Band[];
  venues: Venue[];
  isGlobalAdmin: boolean;
  onClose: () => void;
  onSaved: (
    message: string,
    savedEvent?: BackendEvent,
    warningMessage?: string | null
  ) => Promise<void> | void;
}

export default function EventFormModal({
  editingEvent,
  categories,
  singers,
  bands,
  venues,
  isGlobalAdmin,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const [form, setForm] = useState<EventFormState>(() =>
    buildInitialForm(editingEvent, categories)
  );
  const [minStartDate] = useState<string>(() => {
    const todayMin = getTodayStartDatetimeLocal();
    if (editingEvent) {
      const existingStartLocal = toDatetimeLocalValue(editingEvent.tanggal_mulai);
      if (existingStartLocal && existingStartLocal < todayMin) {
        return "";
      }
    }
    return todayMin;
  });
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancellationReason, setCancellationReason] = useState("");

  // Create-mode inline ticket category (CAT 1/2/3 split Regular + VIP/VVIP/other) setup state
  const [ticketCategories, setTicketCategories] = useState<TicketCategory[]>(
    []
  );
  const [venueAreasByVenueId, setVenueAreasByVenueId] = useState<
    Record<string, VenueArea[]>
  >({});
  const [loadingVenueAreas, setLoadingVenueAreas] = useState(false);
  const [venueAreasError, setVenueAreasError] = useState<string | null>(null);
  const [ticketDrafts, setTicketDrafts] = useState<
    Record<string, TicketDraftEntry>
  >({});

  React.useEffect(() => {
    if (editingEvent) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await ticketCategoryService.getAll({ throwOnError: true });
        if (!cancelled) {
          setTicketCategories(list);
        }
      } catch {
        // Handled when user enables ticket tiers
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingEvent]);

  const regularCategory = React.useMemo(
    () => findInternalRegularCategory(ticketCategories),
    [ticketCategories]
  );

  const nonRegularCategories = React.useMemo(
    () => getNonRegularTicketCategories(ticketCategories),
    [ticketCategories]
  );

  const selectedVenueIdKey = form.venue_id.trim();
  const currentVenueAreas = React.useMemo(
    () =>
      selectedVenueIdKey ? venueAreasByVenueId[selectedVenueIdKey] || [] : [],
    [selectedVenueIdKey, venueAreasByVenueId]
  );

  const catAreaOptions = React.useMemo(
    () => getCatVenueAreaOptions(currentVenueAreas),
    [currentVenueAreas]
  );

  const selectableTierOptions: SelectableEventTierOption[] = React.useMemo(() => {
    const splitCatTiers: SelectableEventTierOption[] = catAreaOptions.map(
      ({ area, cat }) => ({
        key: `cat:${area.id}`,
        label: cat.label,
        isSplitRegular: true,
        kategoriId: regularCategory?.id ?? null,
        kategoriNama: regularCategory?.nama_kategori || "Reguler",
        fixedArea: area,
      })
    );

    const otherTiers: SelectableEventTierOption[] = nonRegularCategories.map(
      (cat) => ({
        key: `master:${cat.id}`,
        label: cat.nama_kategori,
        isSplitRegular: false,
        kategoriId: cat.id,
        kategoriNama: cat.nama_kategori,
        fixedArea: null,
      })
    );

    return [...splitCatTiers, ...otherTiers];
  }, [catAreaOptions, nonRegularCategories, regularCategory]);

  const enabledTierDrafts = React.useMemo(
    () =>
      selectableTierOptions.filter((opt) => ticketDrafts[opt.key]?.enabled),
    [selectableTierOptions, ticketDrafts]
  );

  React.useEffect(() => {
    if (editingEvent || !selectedVenueIdKey) return;
    if (venueAreasByVenueId[selectedVenueIdKey]) return;

    let cancelled = false;
    (async () => {
      try {
        const loadedAreas = await venueService.getAreas(selectedVenueIdKey, {
          throwOnError: true,
        });
        if (!cancelled) {
          setVenueAreasByVenueId((prev) => ({
            ...prev,
            [selectedVenueIdKey]: loadedAreas,
          }));
          setVenueAreasError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setVenueAreasError(
            err instanceof Error
              ? err.message
              : "Failed to load venue areas for ticket setup"
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingVenueAreas(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editingEvent, selectedVenueIdKey, venueAreasByVenueId]);

  const handleVenueChange = (nextVenueId: string) => {
    setForm((prev) => ({ ...prev, venue_id: nextVenueId }));
    setTicketDrafts({});
    setVenueAreasError(null);
    const trimmed = nextVenueId.trim();
    if (!editingEvent && trimmed && !venueAreasByVenueId[trimmed]) {
      setLoadingVenueAreas(true);
    } else {
      setLoadingVenueAreas(false);
    }
  };

  const toggleTierDraft = (option: SelectableEventTierOption) => {
    setTicketDrafts((prev) => {
      const existing = prev[option.key];
      const nextEnabled = !existing?.enabled;

      let resolvedArea: VenueArea | null = option.fixedArea;
      if (!resolvedArea && existing?.venueAreaId) {
        resolvedArea =
          currentVenueAreas.find(
            (a) => String(a.id) === existing.venueAreaId
          ) || null;
      }
      if (!resolvedArea && !option.isSplitRegular && nextEnabled) {
        const takenAreaIds = new Set<number>(
          Object.entries(prev)
            .filter(([k, v]) => k !== option.key && v.enabled && v.venueAreaId)
            .map(([, v]) => Number(v.venueAreaId))
            .filter((id) => Number.isInteger(id) && id > 0)
        );
        resolvedArea = findPreferredVenueAreaForCategory(
          option.label,
          currentVenueAreas,
          takenAreaIds
        );
      }

      return {
        ...prev,
        [option.key]: {
          enabled: nextEnabled,
          venueAreaId: resolvedArea ? String(resolvedArea.id) : existing?.venueAreaId || "",
          harga: existing?.harga ?? "",
          kuota:
            existing?.kuota ||
            (resolvedArea ? String(resolvedArea.kapasitas) : ""),
        },
      };
    });
  };

  const updateTierDraftArea = (
    option: SelectableEventTierOption,
    nextAreaId: string
  ) => {
    setTicketDrafts((prev) => {
      const existing = prev[option.key] || {
        enabled: true,
        venueAreaId: "",
        harga: "",
        kuota: "",
      };
      const prevArea = currentVenueAreas.find(
        (a) => String(a.id) === existing.venueAreaId
      );
      const nextArea = currentVenueAreas.find(
        (a) => String(a.id) === nextAreaId
      );
      const currentQuotaNum = Number(existing.kuota);
      const shouldAutoUpdateQuota =
        !existing.kuota ||
        (prevArea && existing.kuota === String(prevArea.kapasitas)) ||
        (nextArea &&
          Number.isFinite(currentQuotaNum) &&
          currentQuotaNum > nextArea.kapasitas);

      return {
        ...prev,
        [option.key]: {
          ...existing,
          venueAreaId: nextAreaId,
          kuota:
            nextArea && shouldAutoUpdateQuota
              ? String(nextArea.kapasitas)
              : existing.kuota,
        },
      };
    });
  };

  const updateTierDraftField = (
    option: SelectableEventTierOption,
    field: "harga" | "kuota",
    value: string
  ) => {
    setTicketDrafts((prev) => {
      const existing = prev[option.key] || {
        enabled: true,
        venueAreaId: option.fixedArea ? String(option.fixedArea.id) : "",
        harga: "",
        kuota: option.fixedArea ? String(option.fixedArea.kapasitas) : "",
      };
      return {
        ...prev,
        [option.key]: {
          ...existing,
          [field]: value,
        },
      };
    });
  };

  const handleToggleAllTierDrafts = () => {
    if (selectableTierOptions.length === 0) return;
    const allEnabled = enabledTierDrafts.length === selectableTierOptions.length;
    setTicketDrafts((prev) => {
      const next = { ...prev };
      const takenAreaIds = new Set<number>();

      for (const opt of selectableTierOptions) {
        if (opt.fixedArea && !allEnabled) {
          takenAreaIds.add(opt.fixedArea.id);
        }
      }

      for (const opt of selectableTierOptions) {
        const existing = next[opt.key];
        let area: VenueArea | null = opt.fixedArea;
        if (!area && existing?.venueAreaId) {
          const parsedExistingId = Number(existing.venueAreaId);
          if (!takenAreaIds.has(parsedExistingId)) {
            area =
              currentVenueAreas.find((a) => a.id === parsedExistingId) || null;
          }
        }
        if (!area && !opt.isSplitRegular && !allEnabled) {
          area = findPreferredVenueAreaForCategory(
            opt.label,
            currentVenueAreas,
            takenAreaIds
          );
        }
        if (area && !allEnabled) {
          takenAreaIds.add(area.id);
        }

        next[opt.key] = {
          enabled: !allEnabled,
          venueAreaId: area ? String(area.id) : existing?.venueAreaId || "",
          harga: existing?.harga ?? "",
          kuota: existing?.kuota || (area ? String(area.kapasitas) : ""),
        };
      }
      return next;
    });
  };

  const toggleId = (list: number[], id: number) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (uploadingPoster) {
      setError("Please wait until poster upload finishes.");
      return;
    }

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

    if (minStartDate && form.tanggal_mulai < minStartDate) {
      setError("Start date cannot be earlier than today.");
      return;
    }

    const payload: EventPayload = {
      nama_konser: form.nama_konser.trim(),
      category_id: Number(form.category_id),
      tanggal_mulai: startDate.toISOString(),
      status: form.status,
      penjualan_dibuka: form.penjualan_dibuka,
      deskripsi: form.deskripsi.trim() || undefined,
      foto: form.foto.trim() || (editingEvent ? "" : undefined),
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

    if (
      !editingEvent &&
      form.penjualan_dibuka &&
      enabledTierDrafts.length === 0
    ) {
      setError(
        "To open ticket sales immediately, select and configure at least one ticket category (CAT 1-3, VIP, VVIP, etc.), or set Ticket Sales to Closed first."
      );
      return;
    }

    const validatedTicketsToCreate: Array<{
      label: string;
      kategori_id: number;
      venue_area_id: number;
      harga: number;
      kuota: number;
    }> = [];

    if (!editingEvent && enabledTierDrafts.length > 0) {
      const usedAreaSet = new Set<number>();

      for (const opt of enabledTierDrafts) {
        const kategoriId = opt.isSplitRegular
          ? (regularCategory?.id ?? 0)
          : (opt.kategoriId ?? 0);
        if (!kategoriId || kategoriId <= 0) {
          setError(
            opt.isSplitRegular
              ? "Internal Regular / Reguler category was not found. Ask an admin to create it in Ticket Categories before adding CAT 1-3 tickets."
              : `${opt.label}: Ticket category ID is invalid.`
          );
          return;
        }

        const draft = ticketDrafts[opt.key];
        const venueAreaId = opt.fixedArea
          ? opt.fixedArea.id
          : Number(draft?.venueAreaId || 0);
        const areaObj =
          opt.fixedArea ||
          currentVenueAreas.find((a) => a.id === venueAreaId) ||
          null;

        if (!venueAreaId || venueAreaId <= 0 || !areaObj) {
          setError(
            `${opt.label}: Please select a venue area for this ticket category.`
          );
          return;
        }

        if (usedAreaSet.has(venueAreaId)) {
          setError(
            `${opt.label}: Venue area "${areaObj.nama_area}" is already selected by another ticket category in this event.`
          );
          return;
        }
        usedAreaSet.add(venueAreaId);

        const rawHarga = draft?.harga.trim() ?? "";
        const rawKuota = draft?.kuota.trim() ?? "";
        const hargaNum = Number(rawHarga);
        const kuotaNum = Number(rawKuota);

        if (
          rawHarga === "" ||
          !Number.isInteger(hargaNum) ||
          hargaNum < 0
        ) {
          setError(
            `${opt.label}: Price must be filled with a non-negative whole number.`
          );
          return;
        }
        if (
          rawKuota === "" ||
          !Number.isInteger(kuotaNum) ||
          kuotaNum < 0
        ) {
          setError(
            `${opt.label}: Quota must be filled with a non-negative whole number.`
          );
          return;
        }
        if (kuotaNum > areaObj.kapasitas) {
          setError(
            `${opt.label}: Quota cannot exceed area capacity (${areaObj.kapasitas}).`
          );
          return;
        }

        validatedTicketsToCreate.push({
          label: opt.label,
          kategori_id: kategoriId,
          venue_area_id: venueAreaId,
          harga: hargaNum,
          kuota: kuotaNum,
        });
      }
    }

    const isCancellingEvent =
      Boolean(editingEvent) &&
      (editingEvent?.status || "").trim().toLowerCase() !== "cancelled" &&
      form.status.toLowerCase() === "cancelled";
    const trimmedCancelReason = cancellationReason.trim();
    if (isCancellingEvent && !trimmedCancelReason) {
      setError(
        "Alasan pembatalan wajib diisi untuk memproses pembatalan & refund tiket."
      );
      return;
    }

    try {
      setSubmitting(true);
      if (editingEvent) {
        if (isCancellingEvent) {
          const cancelRes = await refundService.cancelEvent(
            editingEvent.id,
            trimmedCancelReason
          );
          await onSaved(
            cancelRes.message ||
              "Event berhasil dibatalkan dan data refund telah dibuat.",
            {
              ...editingEvent,
              ...payload,
              status: "cancelled",
              penjualan_dibuka: false,
            } as BackendEvent
          );
        } else {
          const res = await eventService.update(editingEvent.id, payload);
          await onSaved(res.message || "Event updated successfully", res.data);
        }
      } else {
        const res = await eventService.create(payload);
        const createdEvent = res.data;

        if (createdEvent?.id && validatedTicketsToCreate.length > 0) {
          const results = await Promise.allSettled(
            validatedTicketsToCreate.map((item) =>
              eventTicketService.create(createdEvent.id, {
                kategori_id: item.kategori_id,
                venue_area_id: item.venue_area_id,
                harga: item.harga,
                kuota: item.kuota,
              })
            )
          );

          const failedLabels: string[] = [];
          const createdLabels: string[] = [];
          results.forEach((result, idx) => {
            const label = validatedTicketsToCreate[idx].label;
            if (result.status === "fulfilled") {
              createdLabels.push(label);
            } else {
              const reason =
                result.reason instanceof Error
                  ? result.reason.message
                  : "failed to create";
              failedLabels.push(`${label} (${reason})`);
            }
          });

          if (failedLabels.length > 0) {
            await onSaved(
              `Event "${createdEvent.nama_konser}" was created${
                createdLabels.length > 0
                  ? ` with ${createdLabels.join(", ")}`
                  : ""
              }.`,
              createdEvent,
              `Some ticket tiers failed to create: ${failedLabels.join(
                "; "
              )}. Please complete them in Manage Tickets.`
            );
          } else {
            await onSaved(
              `Event "${createdEvent.nama_konser}" and ${createdLabels.join(
                ", "
              )} ticket tier(s) created successfully.`,
              createdEvent
            );
          }
        } else {
          await onSaved(
            res.message || "Event created successfully",
            createdEvent
          );
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingEvent ? "Edit Event" : "Add Event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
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
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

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
                min={minStartDate || undefined}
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
                min={form.tanggal_mulai || minStartDate || undefined}
                value={form.tanggal_selesai}
                onChange={(e) =>
                  setForm({ ...form, tanggal_selesai: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                disabled={
                  Boolean(editingEvent) &&
                  (editingEvent?.status || "").trim().toLowerCase() ===
                    "cancelled"
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white disabled:bg-slate-50 disabled:text-slate-500"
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
                Ticket Sales
              </label>
              <select
                value={form.penjualan_dibuka ? "open" : "closed"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    penjualan_dibuka: e.target.value === "open",
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                <option value="closed">Closed (Users cannot buy tickets)</option>
                <option value="open">Open (Users can buy tickets)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Venue
              </label>
              <select
                value={form.venue_id}
                onChange={(e) => handleVenueChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
              >
                <option value="">-- No Venue --</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nama} ({v.kota})
                  </option>
                ))}
              </select>
            </div>

            {isGlobalAdmin && (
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
            )}
          </div>

          {Boolean(editingEvent) &&
            (editingEvent?.status || "").trim().toLowerCase() !== "cancelled" &&
            form.status.toLowerCase() === "cancelled" && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2">
                <p className="text-xs font-bold text-rose-800">
                  Konfirmasi Pembatalan Event &amp; Pembuatan Refund
                </p>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  Menyimpan perubahan dengan status <strong>Cancelled</strong>{" "}
                  akan otomatis menutup penjualan tiket, membatalkan tiket aktif,
                  memicu refund otomatis Midtrans untuk order online yang sudah
                  lunas, serta menyiapkan daftar refund offline.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-rose-900 mb-1">
                    Alasan Pembatalan Event <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    required
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    placeholder="Contoh: Kendala cuaca ekstrem / penjadwalan ulang venue"
                    className="w-full px-3 py-2 text-xs border border-rose-300 rounded-md outline-none focus:border-rose-500 bg-white"
                  />
                </div>
              </div>
            )}

          {/* Inline Ticket Category & Price Setup during Event Creation */}
          {!editingEvent && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Ticket Categories &amp; Pricing
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Regular is split into CAT 1, CAT 2, CAT 3 (stored internally
                    as {regularCategory?.nama_kategori || "Regular / Reguler"}),
                    while VIP / VVIP / other categories stay selectable.
                  </p>
                </div>

                {selectedVenueIdKey && selectableTierOptions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleAllTierDrafts}
                    className="px-2.5 py-1 rounded-md border border-[#1D63E8]/30 bg-white text-[11px] font-semibold text-[#1D63E8] hover:bg-blue-50 transition cursor-pointer"
                  >
                    {enabledTierDrafts.length === selectableTierOptions.length
                      ? "Unselect All"
                      : "Select All"}
                  </button>
                )}
              </div>

              {!selectedVenueIdKey ? (
                <p className="text-xs text-slate-500 rounded-lg border border-dashed border-slate-200 bg-white px-3 py-2.5">
                  Select a Venue above to choose categories (CAT 1-3, VIP, VVIP,
                  etc.) and set prices right away, or configure them later in
                  Manage Tickets.
                </p>
              ) : loadingVenueAreas ? (
                <div className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ) : venueAreasError ? (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {venueAreasError}
                </div>
              ) : currentVenueAreas.length === 0 ? (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Selected venue does not have any venue areas yet.
                </p>
              ) : selectableTierOptions.length === 0 ? (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  No ticket categories or CAT 1-3 areas available for this
                  venue.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {catAreaOptions.length > 0 && !regularCategory && (
                    <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                      Internal &ldquo;Regular&rdquo; / &ldquo;Reguler&rdquo;
                      ticket category was not found in master data (required if
                      you select CAT 1, CAT 2, or CAT 3).
                    </div>
                  )}

                  {selectableTierOptions.map((opt) => {
                    const draft = ticketDrafts[opt.key];
                    const isChecked = Boolean(draft?.enabled);
                    const chosenAreaId = opt.fixedArea
                      ? opt.fixedArea.id
                      : Number(draft?.venueAreaId || 0);
                    const chosenAreaObj =
                      opt.fixedArea ||
                      currentVenueAreas.find((a) => a.id === chosenAreaId) ||
                      null;

                    return (
                      <div
                        key={opt.key}
                        className={`rounded-lg border p-3 transition ${
                          isChecked
                            ? "border-[#1D63E8]/50 bg-white shadow-2xs"
                            : "border-slate-200 bg-white/70"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleTierDraft(opt)}
                              className="w-4 h-4 accent-[#1D63E8]"
                            />
                            <span className="text-xs font-bold text-slate-900">
                              {opt.label}
                            </span>
                            {opt.fixedArea && (
                              <span className="text-[11px] text-slate-500 capitalize">
                                ({opt.fixedArea.tipe}, max{" "}
                                {opt.fixedArea.kapasitas})
                              </span>
                            )}
                          </label>
                          {isChecked && opt.isSplitRegular && (
                            <span className="text-[10px] font-semibold text-[#152D9C] bg-[#EEF4FF] px-2 py-0.5 rounded-full">
                              Internal: {opt.kategoriNama}
                            </span>
                          )}
                        </div>

                        {isChecked && (
                          <div
                            className={`grid grid-cols-1 ${
                              opt.fixedArea
                                ? "sm:grid-cols-2"
                                : "sm:grid-cols-3"
                            } gap-2.5 mt-3 pt-2.5 border-t border-slate-100`}
                          >
                            {!opt.fixedArea && (
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Venue Area{" "}
                                  <span className="text-rose-500">*</span>
                                </label>
                                <select
                                  required
                                  value={draft?.venueAreaId || ""}
                                  onChange={(e) =>
                                    updateTierDraftArea(opt, e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
                                >
                                  <option value="">-- Select Area --</option>
                                  {currentVenueAreas.map((area) => (
                                    <option key={area.id} value={area.id}>
                                      {area.nama_area} ({area.tipe}, max{" "}
                                      {area.kapasitas})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Price (IDR){" "}
                                <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="number"
                                min={0}
                                required
                                value={draft?.harga ?? ""}
                                onChange={(e) =>
                                  updateTierDraftField(
                                    opt,
                                    "harga",
                                    e.target.value
                                  )
                                }
                                placeholder="e.g. 250000"
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Quota <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={chosenAreaObj?.kapasitas}
                                required
                                value={
                                  draft?.kuota ??
                                  (chosenAreaObj
                                    ? String(chosenAreaObj.kapasitas)
                                    : "")
                                }
                                onChange={(e) =>
                                  updateTierDraftField(
                                    opt,
                                    "kuota",
                                    e.target.value
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {form.penjualan_dibuka && enabledTierDrafts.length === 0 && (
                <p className="text-[11px] font-medium text-amber-700">
                  Tip: Ticket Sales is set to Open — enable at least one
                  category above or keep Ticket Sales Closed until tickets are
                  ready.
                </p>
              )}
            </div>
          )}

          <PhotoUploadField
            label="Poster Image"
            value={form.foto}
            target="event-photo"
            organizerId={form.organizer_id || editingEvent?.organizer_id}
            onChange={(url) => setForm((prev) => ({ ...prev, foto: url }))}
            onUploadingChange={setUploadingPoster}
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
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingPoster}
              className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition cursor-pointer disabled:opacity-50"
            >
              {uploadingPoster
                ? "Uploading Poster..."
                : submitting
                  ? "Saving..."
                  : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
