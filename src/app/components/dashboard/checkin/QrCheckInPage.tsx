"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import jsQR from "jsqr";
import { BackendEvent, eventService } from "@/lib/event";
import {
  CheckInApiError,
  checkInService,
  CheckInTicketData,
  extractQrTokenUuid,
} from "@/lib/checkIn";
import { formatCustomerTicketLabel } from "@/lib/ticketDisplay";
import { formatTicketSeat } from "@/lib/order";

interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  ok: boolean;
  token: string;
  message: string;
  data?: CheckInTicketData;
  httpStatus?: number;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getEventPriorityRank(status: string): number {
  switch ((status || "").trim().toLowerCase()) {
    case "ongoing":
      return 1;
    case "upcoming":
      return 2;
    case "ended":
      return 3;
    case "draft":
      return 4;
    case "cancelled":
      return 5;
    default:
      return 6;
  }
}

function getEventStatusBadge(status: string): string {
  switch ((status || "").trim().toLowerCase()) {
    case "ongoing":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "upcoming":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "ended":
      return "bg-slate-100 text-slate-600 border-slate-200";
    case "draft":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function getRejectionBadgeLabel(message: string, httpStatus?: number): string {
  const lower = message.toLowerCase();
  if (httpStatus === 403) return "Akses Ditolak";
  if (lower.includes("sudah digunakan")) return "Sudah Digunakan";
  if (lower.includes("tidak terdaftar pada event")) return "Event Tidak Cocok";
  if (lower.includes("belum berstatus paid")) return "Belum Lunas";
  if (lower.includes("dibatalkan")) return "Tiket / Event Dibatalkan";
  if (lower.includes("refund")) return "Sedang Proses Refund";
  if (lower.includes("tidak ditemukan")) return "Tiket Tidak Ditemukan";
  if (lower.includes("format qr_token")) return "Format Token Invalid";
  return "Check-In Ditolak";
}

async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error("Gagal memuat file gambar"));
      imageEl.src = objectUrl;
    });

    const maxDim = 1400;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Canvas tidak didukung pada browser ini");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(
      new Uint8ClampedArray(imageData.data),
      width,
      height,
      { inversionAttempts: "attemptBoth" }
    );
    return decoded?.data ?? null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function QrCheckInPage() {
  const searchParams = useSearchParams();
  const initialEventIdParam = searchParams.get("eventId");

  const [events, setEvents] = useState<BackendEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<number>(0);

  const [qrInput, setQrInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanHistoryEntry | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);

  // Live Camera Scanner State
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraHint, setCameraHint] = useState<string | null>(null);
  const [decodingImage, setDecodingImage] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const tokenInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const submittingRef = useRef(false);
  const lastScanCooldownRef = useRef<{ token: string; ts: number } | null>(null);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const rankDiff =
        getEventPriorityRank(a.status) - getEventPriorityRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      return b.id - a.id;
    });
  }, [events]);

  const selectedEvent = useMemo(
    () => sortedEvents.find((ev) => ev.id === selectedEventId) || null,
    [sortedEvents, selectedEventId]
  );

  // Load Organizer Events
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoadingEvents(true);
        setEventsError(null);
        const evList = await eventService.getOrganizerEvents(undefined, {
          forceRefresh: true,
          throwOnError: true,
        });
        if (cancelled) return;

        setEvents(evList);
        const ordered = [...evList].sort((a, b) => {
          const rankDiff =
            getEventPriorityRank(a.status) - getEventPriorityRank(b.status);
          if (rankDiff !== 0) return rankDiff;
          return b.id - a.id;
        });

        const requestedId = Number(initialEventIdParam);
        const requestedMatch =
          Number.isInteger(requestedId) && requestedId > 0
            ? ordered.find((e) => e.id === requestedId)
            : undefined;

        if (requestedMatch) {
          setSelectedEventId(requestedMatch.id);
        } else if (ordered.length > 0) {
          setSelectedEventId(ordered[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setEventsError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar event organizer"
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingEvents(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialEventIdParam]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraHint(null);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const performCheckIn = useCallback(
    async (rawToken: string, sourceLabel?: string) => {
      const cleanToken = extractQrTokenUuid(rawToken);
      if (!cleanToken) {
        setLastResult({
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          ok: false,
          token: "-",
          message: "Masukkan atau scan QR token terlebih dahulu.",
        });
        return;
      }

      if (!selectedEventId || selectedEventId <= 0) {
        setLastResult({
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          ok: false,
          token: cleanToken,
          message: "Pilih event terlebih dahulu sebelum memindai tiket.",
        });
        return;
      }

      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);

      try {
        const res = await checkInService.checkIn({
          qr_token: cleanToken,
          event_id: selectedEventId,
        });

        const entry: ScanHistoryEntry = {
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          ok: true,
          token: cleanToken,
          message: res.message || "Check-in berhasil",
          data: res.data,
        };
        setLastResult(entry);
        setHistory((prev) => [entry, ...prev].slice(0, 50));
        setQrInput("");
        if (sourceLabel === "camera") {
          setCameraHint(
            `Berhasil: ${res.data.kode_tiket} (${res.data.nama_pemesan})`
          );
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Gagal memproses check-in tiket";
        const httpStatus =
          err instanceof CheckInApiError ? err.status : undefined;

        const entry: ScanHistoryEntry = {
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          ok: false,
          token: cleanToken,
          message,
          httpStatus,
        };
        setLastResult(entry);
        setHistory((prev) => [entry, ...prev].slice(0, 50));
        if (sourceLabel === "camera") {
          setCameraHint(`Ditolak: ${message}`);
        }
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [selectedEventId]
  );

  // Camera live decode loop
  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let lastDecodeMs = 0;

    const scanLoop = (nowMs: number) => {
      if (cancelled) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        nowMs - lastDecodeMs >= 160
      ) {
        lastDecodeMs = nowMs;

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(
            new Uint8ClampedArray(imgData.data),
            canvas.width,
            canvas.height,
            { inversionAttempts: "dontInvert" }
          );

          if (decoded?.data) {
            const candidate = extractQrTokenUuid(decoded.data);
            const nowTs = Date.now();
            const recent = lastScanCooldownRef.current;
            const isSameInCooldown =
              recent &&
              recent.token === candidate &&
              nowTs - recent.ts < 2500;

            if (candidate && !isSameInCooldown && !submittingRef.current) {
              lastScanCooldownRef.current = { token: candidate, ts: nowTs };
              setQrInput(candidate);
              performCheckIn(candidate, "camera");
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(scanLoop);
    };

    rafRef.current = requestAnimationFrame(scanLoop);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, performCheckIn]);

  const handleStartCamera = async () => {
    setCameraError(null);
    setCameraHint(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Browser tidak mendukung akses kamera atau halaman tidak dibuka lewat HTTPS/localhost."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Izin kamera ditolak atau kamera tidak ditemukan.";
      setCameraError(`Tidak dapat menyalakan kamera: ${msg}`);
      stopCamera();
    }
  };

  // Attach MediaStream to <video> if mounted right after cameraActive toggles true
  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [cameraActive]);

  const handleQrFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setDecodingImage(true);
    setCameraError(null);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setLastResult({
          id: `${Date.now()}-${Math.random()}`,
          timestamp: new Date().toISOString(),
          ok: false,
          token: "-",
          message:
            "QR Code tidak terbaca pada gambar tersebut. Pastikan gambar jelas atau gunakan input token manual.",
        });
        return;
      }

      const token = extractQrTokenUuid(decoded);
      setQrInput(token);
      await performCheckIn(token, "image");
    } catch (err) {
      setLastResult({
        id: `${Date.now()}-${Math.random()}`,
        timestamp: new Date().toISOString(),
        ok: false,
        token: "-",
        message:
          err instanceof Error ? err.message : "Gagal membaca gambar QR.",
      });
    } finally {
      setDecodingImage(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
      tokenInputRef.current?.focus();
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        const clean = extractQrTokenUuid(clipText);
        setQrInput(clean);
        tokenInputRef.current?.focus();
      }
    } catch {
      tokenInputRef.current?.focus();
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performCheckIn(qrInput, "manual");
  };

  const successCount = history.filter((item) => item.ok).length;
  const rejectedCount = history.filter((item) => !item.ok).length;

  const isSelectedEventBlocked =
    selectedEvent &&
    ["draft", "cancelled"].includes(
      (selectedEvent.status || "").trim().toLowerCase()
    );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            QR Ticket Check-In
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Validasi QR e-ticket pengunjung di pintu masuk konser. Tiket valid
            akan otomatis berubah status menjadi{" "}
            <span className="font-semibold text-slate-700">used</span>.
          </p>
        </div>

        <Link
          href="/dashboard/events"
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition self-start sm:self-auto"
        >
          ← Kelola Events
        </Link>
      </div>

      {/* Event Selector Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="checkin-event-select"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              1. Pilih Event yang Sedang Check-In
            </label>
            {loadingEvents ? (
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ) : eventsError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {eventsError}
              </div>
            ) : sortedEvents.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                Belum ada event pada akun organizer Anda. Buat atau publikasikan
                event terlebih dahulu.
              </div>
            ) : (
              <select
                id="checkin-event-select"
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(Number(e.target.value));
                  setLastResult(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-300 rounded-xl bg-white outline-none focus:border-[#1D63E8]"
              >
                {sortedEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    #{ev.id} — {ev.nama_konser} ({ev.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          {selectedEvent && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border capitalize ${getEventStatusBadge(
                  selectedEvent.status
                )}`}
              >
                Status Event: {selectedEvent.status}
              </span>
              {selectedEvent.venue?.nama && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  {selectedEvent.venue.nama}
                </span>
              )}
            </div>
          )}
        </div>

        {isSelectedEventBlocked && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Event ini sedang berstatus{" "}
            <span className="font-bold uppercase">{selectedEvent?.status}</span>.
            Backend tidak mengizinkan check-in untuk event draft atau
            dibatalkan.
          </div>
        )}
      </section>

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Scanner + Manual Input */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Pindai QR atau Masukkan Token Tiket
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Bisa memakai kamera live, upload file QR PNG dari tiket
                customer, atau paste token / scanner USB.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={handleStartCamera}
                  disabled={!selectedEventId}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D63E8] hover:bg-[#152D9C] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  Scan Kamera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Hentikan Kamera
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={!selectedEventId || decodingImage || submitting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                {decodingImage ? "Membaca QR..." : "Upload Gambar QR"}
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {cameraError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {cameraError}
              </div>
            )}

            {/* Live Camera Viewfinder */}
            {cameraActive && (
              <div className="space-y-2">
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                  {/* Scan Frame Overlay */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                  </div>
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    Kamera Aktif · Arahkan QR ke kotak
                  </div>
                </div>
                {cameraHint && (
                  <p className="text-xs font-medium text-slate-600 text-center">
                    {cameraHint}
                  </p>
                )}
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />

            {/* Manual Token / USB Scanner Form */}
            <form onSubmit={handleFormSubmit} className="space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="qr-token-input"
                  className="text-xs font-semibold text-slate-700"
                >
                  QR Token (UUID) / Input Scanner USB
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="text-[11px] font-semibold text-[#1D63E8] hover:underline cursor-pointer"
                  >
                    Tempel dari Clipboard
                  </button>
                  {qrInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setQrInput("");
                        tokenInputRef.current?.focus();
                      }}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={tokenInputRef}
                  id="qr-token-input"
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Contoh: 550e8400-e29b-41d4-a716-446655440000"
                  autoComplete="off"
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl outline-none focus:border-[#1D63E8]"
                />
                <button
                  type="submit"
                  disabled={submitting || !selectedEventId || !qrInput.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#152D9C] hover:bg-[#1D63E8] text-white text-sm font-bold transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {submitting ? "Memvalidasi..." : "Check-In Tiket"}
                </button>
              </div>
              <p className="text-[11.5px] text-slate-400">
                Tip: Dari E-Ticket customer Anda bisa klik{" "}
                <span className="font-medium text-slate-600">Salin Token</span>{" "}
                lalu paste di sini, atau klik{" "}
                <span className="font-medium text-slate-600">Download QR</span>{" "}
                lalu upload gambar PNG-nya di atas.
              </p>
            </form>
          </div>
        </section>

        {/* Right: Instant Result Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              3. Hasil Validasi Check-In
            </h2>
          </div>

          <div className="p-5">
            {!lastResult ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF4FF] text-[#1D63E8] flex items-center justify-center">
                  <svg
                    className="w-6 h-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z" />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  Siap memindai tiket pengunjung
                </p>
                <p className="text-xs text-slate-400">
                  Status tiket valid akan langsung diperbarui menjadi{" "}
                  <span className="font-mono font-semibold">used</span>.
                </p>
              </div>
            ) : lastResult.ok && lastResult.data ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      ✓
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-emerald-900">
                        {lastResult.message}
                      </p>
                      <p className="text-[11px] font-mono text-emerald-700">
                        {lastResult.data.kode_tiket}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold uppercase tracking-wide">
                    {lastResult.data.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-white rounded-xl border border-emerald-100 p-3.5">
                  <div>
                    <p className="text-[11px] text-slate-400">Nama Pemesan</p>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {lastResult.data.nama_pemesan}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Tiket / Area</p>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {lastResult.data.nama_tiket
                        ? formatCustomerTicketLabel(lastResult.data.nama_tiket)
                        : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Nomor Kursi</p>
                    <p className="font-bold text-[#1D63E8] mt-0.5">
                      {formatTicketSeat({
                        nomor_kursi: lastResult.data.nomor_kursi,
                        baris_kursi: lastResult.data.baris_kursi,
                      }) || "Area Standing / Bebas"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Waktu Check-In</p>
                    <p className="font-semibold text-slate-700 mt-0.5">
                      {formatDateTime(lastResult.data.used_at)}
                    </p>
                  </div>
                  <div className="col-span-2 pt-2 border-t border-slate-100">
                    <p className="text-[11px] text-slate-400">Event</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {lastResult.data.nama_konser}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      !
                    </span>
                    <p className="text-sm font-extrabold text-rose-900">
                      {getRejectionBadgeLabel(
                        lastResult.message,
                        lastResult.httpStatus
                      )}
                    </p>
                  </div>
                  {lastResult.httpStatus && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-mono font-bold">
                      HTTP {lastResult.httpStatus}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-rose-800 leading-relaxed">
                  {lastResult.message}
                </p>
                {lastResult.token !== "-" && (
                  <p className="text-[11px] font-mono text-rose-600/90 break-all">
                    Token: {lastResult.token}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Session History */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Riwayat Check-In Sesi Ini
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Catatan pemindaian selama halaman ini dibuka.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Berhasil: {successCount}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              Ditolak: {rejectedCount}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Tiket / Token</th>
                <th className="py-3 px-4">Pemesan &amp; Kursi</th>
                <th className="py-3 px-4">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada tiket yang dipindai pada sesi ini.
                  </td>
                </tr>
              ) : (
                history.map((item) => {
                  const seatText = item.data
                    ? formatTicketSeat({
                        nomor_kursi: item.data.nomor_kursi,
                        baris_kursi: item.data.baris_kursi,
                      })
                    : null;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                        {formatDateTime(item.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full font-bold border ${
                            item.ok
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {item.ok ? "USED" : "DITOLAK"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {item.data ? (
                          <div>
                            <p className="font-bold text-slate-900">
                              {item.data.kode_tiket}
                            </p>
                            <p className="text-[10.5px] text-slate-400 truncate max-w-[180px]">
                              {item.token}
                            </p>
                          </div>
                        ) : (
                          <span className="truncate max-w-[200px] block">
                            {item.token}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {item.data ? (
                          <div>
                            <p className="font-semibold text-slate-900">
                              {item.data.nama_pemesan}
                            </p>
                            <p className="text-slate-500">
                              {item.data.nama_tiket
                                ? formatCustomerTicketLabel(
                                    item.data.nama_tiket
                                  )
                                : "-"}
                              {seatText ? ` · ${seatText}` : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {item.message}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
