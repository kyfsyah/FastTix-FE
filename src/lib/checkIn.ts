import { authService } from "./auth";

export interface CheckInTicketPayload {
  qr_token: string;
  event_id: number;
}

export interface CheckInTicketData {
  ticket_id: number;
  kode_tiket: string;
  status: "used" | string;
  used_at: string;
  nama_pemesan: string;
  nama_tiket?: string;
  venue_seat_id?: number | null;
  nomor_kursi?: string | null;
  baris_kursi?: string | null;
  nama_konser: string;
  event_id: number;
}

export interface CheckInTicketResponse {
  message: string;
  data: CheckInTicketData;
}

export class CheckInApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "CheckInApiError";
    this.status = status;
  }
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

const UUID_EXTRACT_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * Mengekstrak UUID qr_token dari hasil scan QR atau input teks manual.
 */
export function extractQrTokenUuid(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const match = trimmed.match(UUID_EXTRACT_REGEX);
  return (match ? match[0] : trimmed).toLowerCase();
}

export const checkInService = {
  async checkIn(
    payload: CheckInTicketPayload
  ): Promise<CheckInTicketResponse> {
    const cleanToken = extractQrTokenUuid(payload.qr_token);
    const res = await authService.authFetch(
      `${API_BASE_URL}/organizer/tickets/check-in`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          qr_token: cleanToken,
          event_id: payload.event_id,
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new CheckInApiError(
        data.message || `Gagal memproses check-in tiket (HTTP ${res.status})`,
        res.status
      );
    }

    return data as CheckInTicketResponse;
  },
};
