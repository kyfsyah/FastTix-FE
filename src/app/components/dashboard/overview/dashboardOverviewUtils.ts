import { BackendEvent } from "@/lib/event";
import { EventTicket } from "@/lib/eventTicket";
import { ManagedUser } from "@/lib/user";

export interface EventTicketSummary {
  quota: number;
  sold: number;
  revenue: number;
  tierCount: number;
}

export interface MonthlyAnalyticsPoint {
  monthIndex: number;
  label: string;
  events: number;
  sold: number;
  quota: number;
  revenue: number;
}

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export type OverviewEventSort =
  | "soonest"
  | "most_sold"
  | "highest_revenue"
  | "latest_created";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatRupiah(amount: number): string {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";

  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000)
      .toFixed(1)
      .replace(/\.0$/, "")
      .replace(".", ",");
    return `${sign}Rp${val} M`;
  }

  if (abs >= 10_000_000) {
    const val = (abs / 1_000_000)
      .toFixed(1)
      .replace(/\.0$/, "")
      .replace(".", ",");
    return `${sign}Rp${val} Jt`;
  }

  return formatRupiah(amount);
}

export function formatEventDate(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function summarizeTickets(tickets: EventTicket[]): EventTicketSummary {
  return tickets.reduce<EventTicketSummary>(
    (acc, t) => {
      const quota = Math.max(0, Number(t.kuota) || 0);
      const sold = Math.max(0, Number(t.terjual) || 0);
      const price = Math.max(0, Number(t.harga) || 0);
      return {
        quota: acc.quota + quota,
        sold: acc.sold + sold,
        revenue: acc.revenue + sold * price,
        tierCount: acc.tierCount + 1,
      };
    },
    { quota: 0, sold: 0, revenue: 0, tierCount: 0 }
  );
}

export function extractEventYears(events: BackendEvent[]): string[] {
  const years = new Set<string>();
  for (const ev of events) {
    if (!ev.tanggal_mulai) continue;
    const d = new Date(ev.tanggal_mulai);
    if (!isNaN(d.getTime())) {
      years.add(String(d.getFullYear()));
    }
  }
  return Array.from(years).sort((a, b) => Number(b) - Number(a));
}

export function buildMonthlyPerformance(
  events: BackendEvent[],
  summaries: Record<number, EventTicketSummary>,
  yearFilter: string
): MonthlyAnalyticsPoint[] {
  const buckets: MonthlyAnalyticsPoint[] = MONTH_LABELS.map((label, idx) => ({
    monthIndex: idx,
    label,
    events: 0,
    sold: 0,
    quota: 0,
    revenue: 0,
  }));

  for (const ev of events) {
    if (!ev.tanggal_mulai) continue;
    const d = new Date(ev.tanggal_mulai);
    if (isNaN(d.getTime())) continue;

    if (yearFilter !== "all" && String(d.getFullYear()) !== yearFilter) {
      continue;
    }

    const bucket = buckets[d.getMonth()];
    const summary = summaries[ev.id];
    bucket.events += 1;
    if (summary) {
      bucket.sold += summary.sold;
      bucket.quota += summary.quota;
      bucket.revenue += summary.revenue;
    }
  }

  return buckets;
}

export function buildUserRoleSlices(users: ManagedUser[]): DonutSlice[] {
  let adminCount = 0;
  let organizerCount = 0;
  let customerCount = 0;

  for (const u of users) {
    const role = (u.role || "").trim().toLowerCase();
    if (role === "superadmin" || role === "admin") {
      adminCount += 1;
    } else if (role === "organizer") {
      organizerCount += 1;
    } else {
      customerCount += 1;
    }
  }

  return [
    {
      id: "admin",
      label: "Admin & Superadmin",
      value: adminCount,
      color: "#93C5FD",
    },
    {
      id: "organizer",
      label: "Organizer",
      value: organizerCount,
      color: "#3B82F6",
    },
    {
      id: "customer",
      label: "Customer",
      value: customerCount,
      color: "#152D9C",
    },
  ];
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runner = async () => {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;
      results[current] = await worker(items[current]);
    }
  };

  const count = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: count }, () => runner()));
  return results;
}
