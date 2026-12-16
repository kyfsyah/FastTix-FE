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
  expired_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  updated_at?: string;
  order_items?: OrderItem[];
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
      throw new Error(data.message || "Gagal membuat pesanan");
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
      throw new Error(data.message || "Gagal mengambil daftar pesanan");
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
    const res = await authService.authFetch(`${API_BASE_URL}/orders/${orderId}`, {
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) {
      throw new Error(data.message || "Gagal mengambil detail pesanan");
    }

    return data.data as Order;
  },
};
