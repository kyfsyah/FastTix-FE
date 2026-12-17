"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SeatPaginationMeta,
  Venue,
  VenueArea,
  VenueSeat,
  venueService,
} from "@/lib/venue";
import { validatePhotoFile } from "@/lib/upload";
import TableActionMenu from "../common/TableActionMenu";

interface VenueDetailPageProps {
  venueId: number;
}

interface AreaFormState {
  nama_area: string;
  tipe: "standing" | "seating";
  kapasitas: string;
}

interface SeatFormState {
  nomor_kursi: string;
  baris: string;
}

interface BulkSeatFormState {
  rowsInput: string;
  startNumber: string;
  endNumber: string;
  prefix: string;
  separator: string;
}

const EMPTY_AREA_FORM: AreaFormState = {
  nama_area: "",
  tipe: "seating",
  kapasitas: "",
};

const EMPTY_SEAT_FORM: SeatFormState = {
  nomor_kursi: "",
  baris: "",
};

const DEFAULT_BULK_SEAT_FORM: BulkSeatFormState = {
  rowsInput: "A, B, C, D, E",
  startNumber: "1",
  endNumber: "10",
  prefix: "",
  separator: "",
};

function isSeatingArea(area?: VenueArea | null): boolean {
  return (area?.tipe || "").trim().toLowerCase() === "seating";
}

function parseBulkRows(raw: string): string[] {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const row of parts) {
    const key = row.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(row);
    }
  }
  return unique;
}

export default function VenueDetailPage({ venueId }: VenueDetailPageProps) {
  const [venue, setVenue] = useState<Venue | null>(null);
  const [areas, setAreas] = useState<VenueArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Area CRUD modal states
  const [isAreaModalOpen, setIsAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<VenueArea | null>(null);
  const [viewingArea, setViewingArea] = useState<VenueArea | null>(null);
  const [areaForm, setAreaForm] = useState<AreaFormState>(EMPTY_AREA_FORM);
  const [submittingArea, setSubmittingArea] = useState(false);
  const [deletingAreaId, setDeletingAreaId] = useState<number | null>(null);

  // Selected area & paginated seats panel
  const [selectedArea, setSelectedArea] = useState<VenueArea | null>(null);
  const [seats, setSeats] = useState<VenueSeat[]>([]);
  const [seatPagination, setSeatPagination] = useState<SeatPaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    total_pages: 0,
  });
  const [loadingSeats, setLoadingSeats] = useState(false);

  // Seat CRUD modal states
  const [isSeatModalOpen, setIsSeatModalOpen] = useState(false);
  const [editingSeat, setEditingSeat] = useState<VenueSeat | null>(null);
  const [viewingSeat, setViewingSeat] = useState<VenueSeat | null>(null);
  const [seatForm, setSeatForm] = useState<SeatFormState>(EMPTY_SEAT_FORM);
  const [submittingSeat, setSubmittingSeat] = useState(false);
  const [deletingSeatId, setDeletingSeatId] = useState<number | null>(null);

  // Bulk seat modal states
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkAreaId, setBulkAreaId] = useState<number | null>(null);
  const [bulkForm, setBulkForm] = useState<BulkSeatFormState>(
    DEFAULT_BULK_SEAT_FORM
  );
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const seatsPanelRef = useRef<HTMLElement | null>(null);

  // Venue layout management states
  const layoutInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedLayoutFile, setSelectedLayoutFile] = useState<File | null>(
    null
  );
  const [layoutPreviewUrl, setLayoutPreviewUrl] = useState<string | null>(null);
  const [uploadingLayout, setUploadingLayout] = useState(false);
  const [deletingLayout, setDeletingLayout] = useState(false);
  const [isLayoutZoomOpen, setIsLayoutZoomOpen] = useState(false);
  const [brokenLayoutUrl, setBrokenLayoutUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (layoutPreviewUrl) {
        URL.revokeObjectURL(layoutPreviewUrl);
      }
    };
  }, [layoutPreviewUrl]);

  useEffect(() => {
    if (!isLayoutZoomOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLayoutZoomOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLayoutZoomOpen]);

  const loadSeats = useCallback(async (areaId: number, page = 1) => {
    try {
      setLoadingSeats(true);
      const res = await venueService.getSeats(areaId, page, 20);
      setSeats(res.data);
      setSeatPagination(res.pagination);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load venue seats"
      );
    } finally {
      setLoadingSeats(false);
    }
  }, []);

  const loadVenueAndAreas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [venueData, areaList] = await Promise.all([
        venueService.getById(venueId),
        venueService.getAreas(venueId, { throwOnError: true }),
      ]);
      setVenue(venueData);
      setAreas(areaList);
      setSelectedArea((prev) => {
        if (prev) {
          const match = areaList.find((a) => a.id === prev.id);
          if (match) return match;
        }
        return areaList[0] || null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load venue details"
      );
    } finally {
      setLoading(false);
    }
  }, [venueId]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [venueData, areaList] = await Promise.all([
          venueService.getById(venueId),
          venueService.getAreas(venueId, { throwOnError: true }),
        ]);

        if (!cancelled) {
          setVenue(venueData);
          setAreas(areaList);
          setSelectedArea(areaList[0] || null);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load venue details"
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
  }, [venueId]);

  const selectedAreaId = selectedArea?.id ?? null;

  useEffect(() => {
    if (!selectedAreaId) return;

    let cancelled = false;
    (async () => {
      try {
        setLoadingSeats(true);
        const res = await venueService.getSeats(selectedAreaId, 1, 20);
        if (!cancelled) {
          setSeats(res.data);
          setSeatPagination(res.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load venue seats"
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSeats(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAreaId]);

  const openCreateAreaModal = () => {
    setEditingArea(null);
    setAreaForm(EMPTY_AREA_FORM);
    setError(null);
    setSuccess(null);
    setIsAreaModalOpen(true);
  };

  const openEditAreaModal = (area: VenueArea) => {
    setEditingArea(area);
    setAreaForm({
      nama_area: area.nama_area,
      tipe: area.tipe === "standing" ? "standing" : "seating",
      kapasitas: String(area.kapasitas),
    });
    setError(null);
    setSuccess(null);
    setIsAreaModalOpen(true);
  };

  const handleAreaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanName = areaForm.nama_area.trim();
    const capNum = Number(areaForm.kapasitas);

    if (!cleanName) {
      setError("Area name is required.");
      return;
    }
    if (!Number.isInteger(capNum) || capNum <= 0) {
      setError("Area capacity must be a positive whole number.");
      return;
    }

    try {
      setSubmittingArea(true);
      if (editingArea) {
        const res = await venueService.updateArea(editingArea.id, {
          nama_area: cleanName,
          tipe: areaForm.tipe,
          kapasitas: capNum,
        });
        setSuccess(res.message || "Venue area updated successfully");
      } else {
        const res = await venueService.createArea(venueId, {
          nama_area: cleanName,
          tipe: areaForm.tipe,
          kapasitas: capNum,
        });
        setSuccess(res.message || "Venue area added successfully");
      }
      setIsAreaModalOpen(false);
      await loadVenueAndAreas();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save venue area"
      );
    } finally {
      setSubmittingArea(false);
    }
  };

  const handleDeleteArea = async (area: VenueArea) => {
    if (!window.confirm(`Delete venue area "${area.nama_area}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      setDeletingAreaId(area.id);
      const res = await venueService.deleteArea(area.id);
      setSuccess(res.message || "Venue area deleted successfully");
      await loadVenueAndAreas();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete venue area"
      );
    } finally {
      setDeletingAreaId(null);
    }
  };

  const openCreateSeatModal = () => {
    if (!selectedArea) return;
    setEditingSeat(null);
    setSeatForm(EMPTY_SEAT_FORM);
    setError(null);
    setSuccess(null);
    setIsSeatModalOpen(true);
  };

  const openEditSeatModal = (seat: VenueSeat) => {
    setEditingSeat(seat);
    setSeatForm({
      nomor_kursi: seat.nomor_kursi,
      baris: seat.baris || "",
    });
    setError(null);
    setSuccess(null);
    setIsSeatModalOpen(true);
  };

  const handleSeatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArea) return;

    setError(null);
    setSuccess(null);

    const cleanNomor = seatForm.nomor_kursi.trim();
    if (!cleanNomor) {
      setError("Seat number is required.");
      return;
    }

    try {
      setSubmittingSeat(true);
      if (editingSeat) {
        const res = await venueService.updateSeat(editingSeat.id, {
          nomor_kursi: cleanNomor,
          baris: seatForm.baris.trim() || null,
        });
        setSuccess(res.message || "Seat updated successfully");
      } else {
        const res = await venueService.createSeat(selectedArea.id, {
          nomor_kursi: cleanNomor,
          baris: seatForm.baris.trim() || null,
        });
        setSuccess(res.message || "Seat added successfully");
      }
      setIsSeatModalOpen(false);
      await loadSeats(selectedArea.id, seatPagination.page || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save seat");
    } finally {
      setSubmittingSeat(false);
    }
  };

  const seatingAreas = areas.filter(isSeatingArea);
  const bulkTargetArea =
    seatingAreas.find((a) => a.id === bulkAreaId) ||
    (isSeatingArea(selectedArea) ? selectedArea : seatingAreas[0]) ||
    null;

  const openBulkSeatModal = (targetArea?: VenueArea) => {
    const chosen =
      (targetArea && isSeatingArea(targetArea) ? targetArea : null) ||
      (isSeatingArea(selectedArea) ? selectedArea : null) ||
      seatingAreas[0] ||
      null;
    if (!chosen) {
      setError("No seating area found in this venue. Add a seating area first.");
      return;
    }
    setSelectedArea(chosen);
    setBulkAreaId(chosen.id);
    setBulkForm(DEFAULT_BULK_SEAT_FORM);
    setError(null);
    setSuccess(null);
    setIsBulkModalOpen(true);
  };

  const parsedBulkRows = parseBulkRows(bulkForm.rowsInput);
  const parsedBulkStart = Number.parseInt(bulkForm.startNumber, 10) || 0;
  const parsedBulkEnd = Number.parseInt(bulkForm.endNumber, 10) || 0;
  const bulkPerRow =
    parsedBulkStart >= 1 && parsedBulkEnd >= parsedBulkStart
      ? parsedBulkEnd - parsedBulkStart + 1
      : 0;
  const bulkTotalCandidates =
    bulkPerRow * (parsedBulkRows.length > 0 ? parsedBulkRows.length : 1);

  const buildBulkSeatPreview = (): string[] => {
    if (bulkTotalCandidates <= 0) return [];
    const prefix = bulkForm.prefix.trim();
    const sep = bulkForm.separator;
    const rows = parsedBulkRows;
    if (rows.length === 0) {
      const sample: string[] = [];
      for (let n = parsedBulkStart; n <= parsedBulkEnd && sample.length < 4; n++) {
        sample.push(`${prefix}${n}`);
      }
      if (parsedBulkEnd - parsedBulkStart + 1 > 4) {
        sample.push("...");
        sample.push(`${prefix}${parsedBulkEnd}`);
      }
      return sample;
    }
    const first = `${prefix}${rows[0]}${sep}${parsedBulkStart}`;
    const last = `${prefix}${rows[rows.length - 1]}${sep}${parsedBulkEnd}`;
    if (bulkTotalCandidates === 1) return [first];
    if (bulkTotalCandidates === 2) return [first, last];
    const second =
      parsedBulkEnd > parsedBulkStart
        ? `${prefix}${rows[0]}${sep}${parsedBulkStart + 1}`
        : `${prefix}${rows[1]}${sep}${parsedBulkStart}`;
    return bulkTotalCandidates <= 3
      ? [first, second, last]
      : [first, second, "...", last];
  };

  const handleBulkSeatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkTargetArea) return;

    setError(null);
    setSuccess(null);

    if (parsedBulkStart < 1) {
      setError("Start number must be at least 1.");
      return;
    }
    if (parsedBulkEnd < parsedBulkStart) {
      setError("End number must be greater than or equal to start number.");
      return;
    }
    if (bulkTotalCandidates > 500) {
      setError("Maximum 500 seats can be generated in a single batch.");
      return;
    }

    try {
      setSubmittingBulk(true);
      const res = await venueService.createBulkSeats(bulkTargetArea.id, {
        rows: parsedBulkRows,
        start_number: parsedBulkStart,
        end_number: parsedBulkEnd,
        prefix: bulkForm.prefix.trim(),
        separator: bulkForm.separator,
      });
      const extraSkip =
        res.data.skipped_count > 0
          ? ` (${res.data.skipped_count} existing duplicates skipped)`
          : "";
      setSelectedArea(bulkTargetArea);
      setSuccess(`[${bulkTargetArea.nama_area}] ${res.message}${extraSkip}`);
      setIsBulkModalOpen(false);
      await loadSeats(bulkTargetArea.id, 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to bulk create seats"
      );
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleDeleteSeat = async (seat: VenueSeat) => {
    if (!selectedArea) return;
    if (!window.confirm(`Delete seat "${seat.nomor_kursi}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      setDeletingSeatId(seat.id);
      const res = await venueService.deleteSeat(seat.id);
      setSuccess(res.message || "Seat deleted successfully");
      const nextPage =
        seats.length === 1 && seatPagination.page > 1
          ? seatPagination.page - 1
          : seatPagination.page || 1;
      await loadSeats(selectedArea.id, nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete seat");
    } finally {
      setDeletingSeatId(null);
    }
  };

  const resetLayoutSelection = () => {
    setSelectedLayoutFile(null);
    setLayoutPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (layoutInputRef.current) {
      layoutInputRef.current.value = "";
    }
  };

  const handleSelectLayoutFile = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validatePhotoFile(file);
    if (validationError) {
      setError(validationError);
      setSuccess(null);
      if (layoutInputRef.current) {
        layoutInputRef.current.value = "";
      }
      return;
    }

    setError(null);
    setSuccess(null);
    setSelectedLayoutFile(file);
    setBrokenLayoutUrl(null);
    setLayoutPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleSaveLayout = async () => {
    if (!venue || !selectedLayoutFile) return;

    try {
      setUploadingLayout(true);
      setError(null);
      setSuccess(null);

      const hasExisting = Boolean(venue.layout_image_url?.trim());
      const res = await venueService.uploadLayout(
        venue.id,
        selectedLayoutFile,
        hasExisting
      );

      if (res.data) {
        setVenue(res.data);
      } else {
        await loadVenueAndAreas();
      }
      setBrokenLayoutUrl(null);
      resetLayoutSelection();
      setSuccess(
        res.message ||
          (hasExisting
            ? "Venue layout replaced successfully."
            : "Venue layout uploaded successfully.")
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload venue layout."
      );
    } finally {
      setUploadingLayout(false);
    }
  };

  const handleDeleteLayout = async () => {
    if (!venue || !venue.layout_image_url?.trim()) return;
    if (
      !window.confirm(
        `Remove the layout image for "${venue.nama}"? Customers will no longer see it.`
      )
    ) {
      return;
    }

    try {
      setDeletingLayout(true);
      setError(null);
      setSuccess(null);

      const res = await venueService.deleteLayout(venue.id);
      if (res.data) {
        setVenue(res.data);
      } else {
        setVenue((prev) => (prev ? { ...prev, layout_image_url: null } : prev));
      }
      resetLayoutSelection();
      setIsLayoutZoomOpen(false);
      setBrokenLayoutUrl(null);
      setSuccess(res.message || "Venue layout deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete venue layout."
      );
    } finally {
      setDeletingLayout(false);
    }
  };

  const activeLayoutUrl = layoutPreviewUrl || venue?.layout_image_url?.trim() || "";
  const canRenderLayoutPreview =
    activeLayoutUrl.length > 0 && brokenLayoutUrl !== activeLayoutUrl;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/venues"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#1D63E8] transition mb-2"
        >
          <span>←</span>
          <span>Back to Venues</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {venue ? venue.nama : "Venue Details"}
            </h1>
            {venue && (
              <p className="text-sm text-slate-500 mt-1">
                {venue.alamat}, {venue.kota}
                {venue.provinsi ? `, ${venue.provinsi}` : ""} — Capacity:{" "}
                <span className="font-semibold text-slate-700">
                  {venue.kapasitas_total.toLocaleString("en-US")}
                </span>
              </p>
            )}
          </div>
        </div>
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

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-10 text-center text-sm text-slate-400">
          Loading venue details...
        </div>
      ) : venue ? (
        <>
          {/* Venue Layout / Seating Plan */}
          <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Venue Layout / Seating Plan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload a floor plan or seating chart (JPEG, PNG, WebP, max 5
                  MB) visible on customer event pages.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={layoutInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleSelectLayoutFile}
                  className="hidden"
                />

                {!selectedLayoutFile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => layoutInputRef.current?.click()}
                      disabled={uploadingLayout || deletingLayout}
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {venue.layout_image_url?.trim()
                        ? "Replace Layout"
                        : "Upload Layout"}
                    </button>

                    {venue.layout_image_url?.trim() && (
                      <button
                        type="button"
                        onClick={handleDeleteLayout}
                        disabled={uploadingLayout || deletingLayout}
                        className="inline-flex items-center justify-center px-3.5 py-2 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {deletingLayout ? "Deleting..." : "Delete Layout"}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveLayout}
                      disabled={uploadingLayout}
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {uploadingLayout ? "Saving..." : "Save Layout"}
                    </button>
                    <button
                      type="button"
                      onClick={resetLayoutSelection}
                      disabled={uploadingLayout}
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="p-4">
              {selectedLayoutFile && (
                <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Preview ready: <strong>{selectedLayoutFile.name}</strong> (
                    {(selectedLayoutFile.size / 1024).toFixed(0)} KB). Click{" "}
                    <strong>Save Layout</strong> to publish.
                  </span>
                </div>
              )}

              {canRenderLayoutPreview ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsLayoutZoomOpen(true)}
                    className="block w-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#1D63E8]"
                    aria-label="Enlarge venue layout preview"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeLayoutUrl}
                      alt={`${venue.nama} seating layout`}
                      onError={() => setBrokenLayoutUrl(activeLayoutUrl)}
                      className="w-full max-h-[340px] object-contain mx-auto"
                    />
                  </button>
                  <div className="px-3.5 py-2 border-t border-slate-200/70 bg-white flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {layoutPreviewUrl
                        ? "Unsaved local preview"
                        : "Published venue layout"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsLayoutZoomOpen(true)}
                      className="font-semibold text-[#1D63E8] hover:underline cursor-pointer"
                    >
                      View Full Size
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    No venue layout uploaded yet.
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Click Upload Layout above to add a seating plan or floor map.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Venue Areas Table */}
          <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Venue Areas
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Define standing or seating sections inside this venue. Click an
                  area to manage its seats.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {seatingAreas.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openBulkSeatModal()}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-md border border-[#1D63E8] text-[#1D63E8] hover:bg-blue-50 text-xs font-semibold transition cursor-pointer"
                  >
                    Bulk Add Seats
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateAreaModal}
                  className="inline-flex items-center justify-center px-3.5 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer"
                >
                  Add Area
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4 w-16">ID</th>
                    <th className="py-3 px-4">Area Name</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Seats</th>
                    <th className="py-3 px-4 text-center w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {areas.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-slate-400"
                      >
                        No venue areas configured yet.
                      </td>
                    </tr>
                  ) : (
                    areas.map((area) => {
                      const isSelected = selectedArea?.id === area.id;
                      return (
                        <tr
                          key={area.id}
                          className={
                            isSelected
                              ? "bg-blue-50/40"
                              : "hover:bg-slate-50/70"
                          }
                        >
                          <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                            #{area.id}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {area.nama_area}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                                isSeatingArea(area)
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {area.tipe}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {area.kapasitas.toLocaleString("en-US")}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedArea(area);
                                  seatsPanelRef.current?.scrollIntoView({
                                    behavior: "smooth",
                                    block: "start",
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                                  isSelected
                                    ? "bg-[#1D63E8] text-white"
                                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                              >
                                {isSelected ? "Selected" : "Manage Seats"}
                              </button>
                              {isSeatingArea(area) && (
                                <button
                                  type="button"
                                  onClick={() => openBulkSeatModal(area)}
                                  className="px-2.5 py-1 rounded-md border border-[#1D63E8]/40 text-[#1D63E8] hover:bg-blue-50 text-xs font-semibold transition cursor-pointer"
                                >
                                  + Bulk Seats
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <TableActionMenu
                              label={`Actions for ${area.nama_area}`}
                              disabled={deletingAreaId === area.id}
                              onView={() => setViewingArea(area)}
                              onEdit={() => openEditAreaModal(area)}
                              onDelete={() => handleDeleteArea(area)}
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Venue Seats Panel for Selected Area */}
          {selectedArea && (
            <section
              ref={seatsPanelRef}
              className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden"
            >
              <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Seats — {selectedArea.nama_area}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Total seats: {seatPagination.total} (Area type:{" "}
                    <span className="capitalize font-medium">
                      {selectedArea.tipe}
                    </span>
                    , capacity: {selectedArea.kapasitas})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isSeatingArea(selectedArea) && (
                    <button
                      type="button"
                      onClick={() => openBulkSeatModal(selectedArea)}
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded-md border border-[#1D63E8] text-[#1D63E8] hover:bg-blue-50 text-xs font-semibold transition cursor-pointer"
                    >
                      Bulk Add Seats
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCreateSeatModal}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer"
                  >
                    Add Seat
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                      <th className="py-3 px-4 w-16">ID</th>
                      <th className="py-3 px-4">Seat Number</th>
                      <th className="py-3 px-4">Row</th>
                      <th className="py-3 px-4 text-center w-24">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loadingSeats ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-10 text-center text-slate-400"
                        >
                          Loading seats...
                        </td>
                      </tr>
                    ) : seats.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-10 text-center text-slate-400"
                        >
                          No seats registered for this area.
                        </td>
                      </tr>
                    ) : (
                      seats.map((seat) => (
                        <tr key={seat.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                            #{seat.id}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {seat.nomor_kursi}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {seat.baris || "-"}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <TableActionMenu
                              label={`Actions for seat ${seat.nomor_kursi}`}
                              disabled={deletingSeatId === seat.id}
                              onView={() => setViewingSeat(seat)}
                              onEdit={() => openEditSeatModal(seat)}
                              onDelete={() => handleDeleteSeat(seat)}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {seatPagination.total_pages > 1 && (
                <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Page {seatPagination.page} of {seatPagination.total_pages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={seatPagination.page <= 1 || loadingSeats}
                      onClick={() =>
                        loadSeats(selectedArea.id, seatPagination.page - 1)
                      }
                      className="px-3 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={
                        seatPagination.page >= seatPagination.total_pages ||
                        loadingSeats
                      }
                      onClick={() =>
                        loadSeats(selectedArea.id, seatPagination.page + 1)
                      }
                      className="px-3 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      ) : null}

      {/* View Area Modal */}
      {viewingArea && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Area Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingArea(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Area Name
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingArea.nama_area}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Type
                  </p>
                  <p className="capitalize text-slate-700 mt-0.5">
                    {viewingArea.tipe}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Capacity
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    {viewingArea.kapasitas.toLocaleString("en-US")}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingArea(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArea(viewingArea);
                    setViewingArea(null);
                  }}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer"
                >
                  Manage Seats
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Area Modal */}
      {isAreaModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingArea ? "Edit Venue Area" : "Add Venue Area"}
              </h2>
              <button
                type="button"
                onClick={() => setIsAreaModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleAreaSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Area Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={areaForm.nama_area}
                  onChange={(e) =>
                    setAreaForm({ ...areaForm, nama_area: e.target.value })
                  }
                  placeholder="e.g. Festival A, VIP Tribune"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={areaForm.tipe}
                    onChange={(e) =>
                      setAreaForm({
                        ...areaForm,
                        tipe:
                          e.target.value === "standing"
                            ? "standing"
                            : "seating",
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
                  >
                    <option value="seating">Seating</option>
                    <option value="standing">Standing</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Capacity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={areaForm.kapasitas}
                    onChange={(e) =>
                      setAreaForm({ ...areaForm, kapasitas: e.target.value })
                    }
                    placeholder="500"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAreaModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingArea}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {submittingArea ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Seat Modal */}
      {viewingSeat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Seat Details
              </h2>
              <button
                type="button"
                onClick={() => setViewingSeat(null)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Seat Number
                </p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {viewingSeat.nomor_kursi}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Row
                </p>
                <p className="text-slate-700 mt-0.5">
                  {viewingSeat.baris || "-"}
                </p>
              </div>
              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingSeat(null)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Seat Modal */}
      {isSeatModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingSeat ? "Edit Seat" : "Add Seat"}
              </h2>
              <button
                type="button"
                onClick={() => setIsSeatModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSeatSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Seat Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={seatForm.nomor_kursi}
                  onChange={(e) =>
                    setSeatForm({ ...seatForm, nomor_kursi: e.target.value })
                  }
                  placeholder="e.g. A-01"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Row (Optional)
                </label>
                <input
                  type="text"
                  value={seatForm.baris}
                  onChange={(e) =>
                    setSeatForm({ ...seatForm, baris: e.target.value })
                  }
                  placeholder="e.g. A"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSeatModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSeat}
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {submittingSeat ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Seats Modal */}
      {isBulkModalOpen && bulkTargetArea && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Bulk Add Seats — {bulkTargetArea.nama_area}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Capacity: {bulkTargetArea.kapasitas.toLocaleString("en-US")}
                  {selectedArea?.id === bulkTargetArea.id
                    ? ` · Existing seats shown: ${seatPagination.total}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleBulkSeatSubmit} className="p-5 space-y-4">
              {seatingAreas.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Seating Area <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={bulkTargetArea.id}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setBulkAreaId(nextId);
                      const nextArea = seatingAreas.find((a) => a.id === nextId);
                      if (nextArea) {
                        setSelectedArea(nextArea);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
                  >
                    {seatingAreas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nama_area} (cap: {area.kapasitas.toLocaleString("en-US")})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rows (Comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={bulkForm.rowsInput}
                  onChange={(e) =>
                    setBulkForm({ ...bulkForm, rowsInput: e.target.value })
                  }
                  placeholder="e.g. A, B, C, D, E"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Leave empty for numbered-only seats without row labels.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Start Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={bulkForm.startNumber}
                    onChange={(e) =>
                      setBulkForm({ ...bulkForm, startNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    End Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={bulkForm.endNumber}
                    onChange={(e) =>
                      setBulkForm({ ...bulkForm, endNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Prefix (Optional)
                  </label>
                  <input
                    type="text"
                    value={bulkForm.prefix}
                    onChange={(e) =>
                      setBulkForm({ ...bulkForm, prefix: e.target.value })
                    }
                    placeholder="e.g. VIP-"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Row Separator (Optional)
                  </label>
                  <input
                    type="text"
                    value={bulkForm.separator}
                    onChange={(e) =>
                      setBulkForm({ ...bulkForm, separator: e.target.value })
                    }
                    placeholder="e.g. -"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    Preview ({bulkTotalCandidates} seats)
                  </span>
                  {bulkTotalCandidates > 500 && (
                    <span className="text-[11px] font-semibold text-rose-600">
                      Max 500 per batch
                    </span>
                  )}
                </div>
                <p className="font-mono text-[11.5px] text-slate-600">
                  {bulkTotalCandidates > 0
                    ? buildBulkSeatPreview().join(", ")
                    : "Enter a valid start and end number range."}
                </p>
                {bulkTargetArea.kapasitas > 0 &&
                  selectedArea?.id === bulkTargetArea.id &&
                  seatPagination.total + bulkTotalCandidates >
                    bulkTargetArea.kapasitas && (
                    <p className="text-[11px] text-amber-700">
                      Note: Total exceeds area capacity ({bulkTargetArea.kapasitas}) unless some numbers already exist and get skipped.
                    </p>
                  )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingBulk ||
                    bulkTotalCandidates <= 0 ||
                    bulkTotalCandidates > 500
                  }
                  className="px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {submittingBulk
                    ? "Generating..."
                    : `Generate ${bulkTotalCandidates} Seats`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Layout Preview Modal */}
      {isLayoutZoomOpen && canRenderLayoutPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Venue layout full view"
          onClick={() => setIsLayoutZoomOpen(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {venue?.nama ? `${venue.nama} — Layout` : "Venue Layout"}
              </h3>
              <button
                type="button"
                onClick={() => setIsLayoutZoomOpen(false)}
                className="px-3 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-4 overflow-auto bg-slate-50 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeLayoutUrl}
                alt={`${venue?.nama || "Venue"} seating layout`}
                className="max-w-full max-h-[76vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
