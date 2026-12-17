import { authService } from "./auth";
import { eventService } from "./event";

export type EventRefundStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed";

export type EventRefundChannel =
  | "midtrans"
  | "offline_cash"
  | "offline_transfer";

export interface EventRefundSummary {
  total_refunds: number;
  pending_count: number;
  processing_count: number;
  succeeded_count: number;
  failed_count: number;
  total_refund_amount: number;
  succeeded_amount: number;
  outstanding_amount: number;
}

export interface EventRefundItem {
  id: number;
  order_id: number;
  kode_order?: string;
  nama_pemesan?: string;
  email_pemesan?: string;
  no_hp?: string;
  payment_id: number;
  event_id: number;
  refund_type: string;
  refund_channel: string;
  refund_key: string;
  midtrans_refund_id?: string | null;
  ticket_amount: number;
  admin_fee_amount: number;
  late_settlement_amount: number;
  total_refund_amount: number;
  status: string;
  reason?: string | null;
  manual_reference?: string | null;
  failure_reason?: string | null;
  requested_by?: number | null;
  processed_by?: number | null;
  requested_at: string;
  processed_at?: string | null;
  updated_at: string;
}

export interface CancelEventResult {
  event_id: number;
  event_status: string;
  penjualan_dibuka: boolean;
  cancelled_orders: number;
  cancelled_tickets: number;
  refunds_created: number;
  midtrans_succeeded: number;
  midtrans_failed: number;
  offline_pending: number;
  summary: EventRefundSummary;
  refunds: EventRefundItem[];
}

export interface CancelEventResponse {
  message: string;
  data: CancelEventResult;
}

export interface EventRefundListResponse {
  message: string;
  summary: EventRefundSummary;
  data: EventRefundItem[];
}

export interface ProcessRefundResponse {
  message: string;
  data: EventRefundItem;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export const EMPTY_REFUND_SUMMARY: EventRefundSummary = {
  total_refunds: 0,
  pending_count: 0,
  processing_count: 0,
  succeeded_count: 0,
  failed_count: 0,
  total_refund_amount: 0,
  succeeded_amount: 0,
  outstanding_amount: 0,
};

export function getRefundStatusMeta(status?: string): {
  label: string;
  customerLabel: string;
  badgeClass: string;
} {
  switch ((status || "").trim().toLowerCase()) {
    case "succeeded":
      return {
        label: "Succeeded",
        customerLabel: "Dana Dikembalikan",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "processing":
      return {
        label: "Processing",
        customerLabel: "Sedang Diproses",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
      };
    case "failed":
      return {
        label: "Failed",
        customerLabel: "Menunggu Penyelesaian Manual",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      };
    default:
      return {
        label: "Pending",
        customerLabel: "Menunggu Proses Refund",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      };
  }
}

export function getRefundChannelLabel(channel?: string): string {
  switch ((channel || "").trim().toLowerCase()) {
    case "midtrans":
      return "Midtrans";
    case "offline_transfer":
      return "Transfer Offline";
    case "offline_cash":
      return "Cash / Loket Offline";
    default:
      return channel || "-";
  }
}

export const refundService = {
  async cancelEvent(
    eventId: number | string,
    reason: string,
    autoProcessMidtrans = true
  ): Promise<CancelEventResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/events/${eventId}/cancel`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reason.trim(),
          auto_process_midtrans: autoProcessMidtrans,
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new Error(data.message || "Gagal membatalkan event");
    }

    eventService.clearCache();
    return data as CancelEventResponse;
  },

  async getEventRefunds(
    eventId: number | string,
    status?: string
  ): Promise<EventRefundListResponse> {
    const params = new URLSearchParams();
    if (status && status.trim()) {
      params.set("status", status.trim().toLowerCase());
    }
    const qs = params.toString();
    const url = `${API_BASE_URL}/events/${eventId}/refunds${qs ? `?${qs}` : ""}`;

    const res = await authService.authFetch(url, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Gagal memuat data refund event");
    }

    return {
      message: data.message || "OK",
      summary: data.summary || EMPTY_REFUND_SUMMARY,
      data: Array.isArray(data.data) ? (data.data as EventRefundItem[]) : [],
    };
  },

  async processRefund(
    refundId: number | string,
    manualReference?: string
  ): Promise<ProcessRefundResponse> {
    const body =
      manualReference && manualReference.trim()
        ? { manual_reference: manualReference.trim() }
        : {};

    const res = await authService.authFetch(
      `${API_BASE_URL}/refunds/${refundId}/process`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new Error(data.message || "Gagal memproses refund");
    }

    return data as ProcessRefundResponse;
  },
};
