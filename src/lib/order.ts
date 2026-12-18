import { authService } from "./auth";

export interface OrderItem {
  id: number;
  order_id: number;
  event_ticket_id: number;
  nama_tiket: string;
  harga: number;
  quantity: number;
  subtotal: number;
  created_at?: string;
}

export interface OrderEventSummary {
  id: number;
  nama_konser: string;
  foto?: string | null;
  tanggal_mulai: string;
  tanggal_selesai?: string | null;
  status?: string;
  nama_venue?: string;
}

export interface OrderRefundSummary {
  id: number;
  refund_type: string;
  refund_channel: string;
  refund_key: string;
  midtrans_refund_id?: string | null;
  ticket_amount: number;
  admin_fee_amount: number;
  total_refund_amount: number;
  status: "pending" | "processing" | "succeeded" | "failed" | string;
  reason?: string | null;
  manual_reference?: string | null;
  requested_at: string;
  processed_at?: string | null;
}

export interface OrderVenueSummary {
  id: number;
  nama: string;
  kota?: string;
}

export interface OrderPaymentSummary {
  status: string;
  metode_pembayaran: string;
  jumlah_bayar: number;
  payment_type?: string | null;
  transaction_status?: string | null;
  settlement_time?: string | null;
  verified_at?: string | null;
}

export interface TicketSeatInfo {
  venue_seat_id?: number | null;
  nomor_kursi?: string | null;
  baris_kursi?: string | null;
  tipe_area?: "seating" | "standing" | string;
}

export interface OrderIssuedTicket extends TicketSeatInfo {
  id: number;
  order_item_id: number;
  kode_tiket: string;
  qr_token: string;
  status: "valid" | "used" | "cancelled" | string;
  issued_at?: string | null;
  used_at?: string | null;
  nama_tiket: string;
}

export interface CustomerTicket extends TicketSeatInfo {
  id: number;
  order_id: number;
  order_item_id: number;
  kode_order?: string;
  kode_tiket: string;
  qr_token: string;
  status: "valid" | "used" | "cancelled" | string;
  issued_at?: string | null;
  used_at?: string | null;
  nama_tiket: string;
  nama_konser?: string;
  event_status?: string;
  foto_konser?: string | null;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
  nama_venue?: string;
  kota_venue?: string;
  refund?: OrderRefundSummary | null;
}

export interface PayOrderData {
  order_id: number;
  kode_order: string;
  payment_id: number;
  payment_status: string;
  midtrans_order_id: string;
  snap_token: string;
  redirect_url: string;
}

export interface PayOrderResponse {
  message: string;
  data: PayOrderData;
}

export interface SyncOrderPaymentData {
  midtrans_order_id?: string;
  order_id: number;
  order_status: string;
  payment_id?: number;
  payment_status?: string;
  transaction_status?: string;
  total_tiket?: number;
}

export interface SyncOrderPaymentResult {
  message: string;
  data?: SyncOrderPaymentData;
}

/**
 * Teks kursi untuk ditampilkan di e-ticket, mis. "Baris A · No. A12".
 * Mengembalikan null jika tiket belum/tidak memiliki kursi.
 */
export function formatTicketSeat(ticket: TicketSeatInfo): string | null {
  const nomor = ticket.nomor_kursi?.trim();
  if (nomor) {
    const baris = ticket.baris_kursi?.trim();
    return baris ? `Baris ${baris} · No. ${nomor}` : `No. ${nomor}`;
  }
  if (ticket.tipe_area?.toLowerCase() === "standing") {
    return "Area Standing (bebas)";
  }
  return null;
}

export class OrderApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OrderApiError";
    this.status = status;
  }
}

export interface Order {
  id: number;
  kode_order: string;
  user_id?: number;
  nama_pemesan: string;
  email_pemesan: string;
  no_hp: string;
  subtotal: number;
  admin_fee: number;
  total_harga: number;
  status: "pending" | "paid" | "cancelled" | "expired" | string;
  sales_channel?: "online" | "offline" | string;
  payment_status?: string;
  expired_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  updated_at?: string;
  event?: OrderEventSummary | null;
  venue?: OrderVenueSummary | null;
  payment?: OrderPaymentSummary | null;
  refund?: OrderRefundSummary | null;
  order_items?: OrderItem[];
  tickets?: OrderIssuedTicket[];
}

export interface CreateOrderItemPayload {
  event_ticket_id: number;
  quantity: number;
}

export interface CreateOrderPayload {
  nama_pemesan: string;
  email_pemesan: string;
  no_hp: string;
  items: CreateOrderItemPayload[];
}

export interface CreateOfflineOrderPayload {
  event_id: number;
  nama_pemesan: string;
  email_pemesan: string;
  no_hp: string;
  metode_pembayaran: "cash" | "transfer";
  items: CreateOrderItemPayload[];
}

export interface OfflineOrderResponse {
  message: string;
  data?: Order;
  payment?: OrderPaymentSummary;
}

export interface ConfirmOfflinePaymentData {
  order_id: number;
  status: string;
  payment_status: string;
  total_tiket: number;
}

export interface ConfirmOfflinePaymentResult {
  message: string;
  data?: ConfirmOfflinePaymentData;
}

export interface GetOrganizerOfflineOrdersParams {
  page?: number;
  limit?: number;
  status?: string;
  eventId?: number;
  q?: string;
}

export interface OrderPaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface OrderResponse {
  message: string;
  data?: Order;
}

export interface OrderListResponse {
  message: string;
  data: Order[];
  pagination: OrderPaginationMeta;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

/**
 * Matches backend calculateOrderAdminFee: 5% of subtotal in integer Rupiah (half-up rounding).
 */
export function calculateOrderAdminFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  let fee = Math.floor(subtotal / 20);
  if (subtotal % 20 >= 10) {
    fee += 1;
  }
  return fee;
}

export const orderService = {
  async create(payload: CreateOrderPayload): Promise<OrderResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal membuat pesanan",
        res.status
      );
    }

    return data as OrderResponse;
  },

  async getMyOrders(page = 1, limit = 20): Promise<OrderListResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/orders?page=${page}&limit=${limit}`,
      { cache: "no-store" }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal mengambil daftar pesanan",
        res.status
      );
    }

    return {
      message: data.message || "OK",
      data: Array.isArray(data.data) ? data.data : [],
      pagination: data.pagination || {
        page,
        limit,
        total: 0,
        total_pages: 0,
      },
    };
  },

  async getMyOrderById(orderId: number | string): Promise<Order> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/orders/${orderId}`,
      {
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new OrderApiError(
        data.message || "Gagal mengambil detail pesanan",
        res.status
      );
    }

    return data.data as Order;
  },

  async payOrder(orderId: number | string): Promise<PayOrderResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/orders/${orderId}/pay`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new OrderApiError(
        data.message || "Gagal membuat transaksi pembayaran",
        res.status
      );
    }

    return data as PayOrderResponse;
  },

  /**
   * Meminta backend mengecek status transaksi langsung ke Midtrans (Core API)
   * agar order tetap tersinkron walau webhook tidak bisa menjangkau localhost.
   */
  async syncPayment(orderId: number | string): Promise<SyncOrderPaymentResult> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/orders/${orderId}/sync-payment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal memeriksa status pembayaran",
        res.status
      );
    }

    return data as SyncOrderPaymentResult;
  },

  async getMyOrderTickets(orderId: number | string): Promise<CustomerTicket[]> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/orders/${orderId}/tickets`,
      {
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal mengambil daftar tiket pesanan",
        res.status
      );
    }

    return Array.isArray(data.data) ? (data.data as CustomerTicket[]) : [];
  },

  async getMyTicketDetail(
    identifier: number | string
  ): Promise<CustomerTicket> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/tickets/${encodeURIComponent(String(identifier))}`,
      {
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new OrderApiError(
        data.message || "Gagal mengambil detail tiket",
        res.status
      );
    }

    return data.data as CustomerTicket;
  },

  async getOrganizerOfflineOrders(
    params?: GetOrganizerOfflineOrdersParams
  ): Promise<OrderListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.eventId) query.set("event_id", String(params.eventId));
    if (params?.q?.trim()) query.set("q", params.q.trim());

    const suffix = query.toString();
    const url = suffix
      ? `${API_BASE_URL}/organizer/orders?${suffix}`
      : `${API_BASE_URL}/organizer/orders`;

    const res = await authService.authFetch(url, {
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal mengambil daftar order offline",
        res.status
      );
    }

    return {
      message: data.message || "",
      data: Array.isArray(data.data) ? (data.data as Order[]) : [],
      pagination: data.pagination || {
        page: params?.page || 1,
        limit: params?.limit || 20,
        total: 0,
        total_pages: 0,
      },
    };
  },

  async getOrganizerOfflineOrderById(orderId: number | string): Promise<Order> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/organizer/orders/${orderId}`,
      {
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new OrderApiError(
        data.message || "Gagal mengambil detail order offline",
        res.status
      );
    }

    return data.data as Order;
  },

  async createOfflineOrder(
    payload: CreateOfflineOrderPayload
  ): Promise<OfflineOrderResponse> {
    const res = await authService.authFetch(`${API_BASE_URL}/organizer/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal membuat order offline",
        res.status
      );
    }

    return data as OfflineOrderResponse;
  },

  async confirmOfflineOrderPayment(
    orderId: number | string,
    notes?: string
  ): Promise<ConfirmOfflinePaymentResult> {
    const trimmedNotes = notes?.trim() || "";
    const res = await authService.authFetch(
      `${API_BASE_URL}/organizer/orders/${orderId}/confirm-payment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(trimmedNotes ? { notes: trimmedNotes } : {}),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new OrderApiError(
        data.message || "Gagal mengonfirmasi pembayaran offline",
        res.status
      );
    }

    return data as ConfirmOfflinePaymentResult;
  },
};
