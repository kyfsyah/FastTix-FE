"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { BackendEvent, eventService } from "@/lib/event";
import { eventTicketService } from "@/lib/eventTicket";
import { categoryService, EventCategory } from "@/lib/category";
import { ticketCategoryService } from "@/lib/ticketCategory";
import { singerService, Singer } from "@/lib/singer";
import { bandService, Band } from "@/lib/band";
import { venueService, Venue } from "@/lib/venue";
import { ManagedUser, userService } from "@/lib/user";
import EventFormModal from "../events/EventFormModal";
import {
  DistributionDonutCard,
  PerformanceBarChart,
} from "./OverviewCharts";
import { OverviewEventsTable } from "./OverviewEventsTable";
import {
  DonutSlice,
  EventTicketSummary,
  buildMonthlyPerformance,
  buildUserRoleSlices,
  extractEventYears,
  formatCompactRupiah,
  formatRupiah,
  mapWithConcurrency,
  summarizeTickets,
} from "./dashboardOverviewUtils";

interface MasterDataCounts {
  venues: number;
  eventCategories: number;
  ticketCategories: number;
  singers: number;
  bands: number;
}

interface KpiCardItem {
  id: string;
  label: string;
  value: string;
  valueTitle?: string;
  badgeText: string;
  badgeTone: "blue" | "emerald" | "amber" | "slate";
  hint: string;
  icon: React.ReactNode;
}

const BADGE_TONE_CLASSES: Record<KpiCardItem["badgeTone"], string> = {
  blue: "bg-blue-50 text-[#1D63E8] border-blue-200/80",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  amber: "bg-amber-50 text-amber-700 border-amber-200/80",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function DashboardOverviewPage() {
  const [user, setUser] = useState<User | null>(null);
  const [events, setEvents] = useState<BackendEvent[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [ticketSummaries, setTicketSummaries] = useState<
    Record<number, EventTicketSummary>
  >({});
  const [masterCounts, setMasterCounts] = useState<MasterDataCounts>({
    venues: 0,
    eventCategories: 0,
    ticketCategories: 0,
    singers: 0,
    bands: 0,
  });

  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState("all");

  // Lazy-loaded options for inline Event Edit modal
  const [editingEvent, setEditingEvent] = useState<BackendEvent | null>(null);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [singers, setSingers] = useState<Singer[]>([]);
  const [bands, setBands] = useState<Band[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [hasLoadedLookups, setHasLoadedLookups] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchDashboardData = useCallback(
    async (options?: { forceRefresh?: boolean; isCancelled?: () => boolean }) => {
      const cancelled = options?.isCancelled ?? (() => false);
      const force = Boolean(options?.forceRefresh);

      try {
        if (force) {
          setRefreshing(true);
        }
        setError(null);

        const [profileRes, evList] = await Promise.all([
          authService.getProfile({ forceRefresh: force }).catch(() => null),
          eventService.getOrganizerEvents(undefined, {
            throwOnError: true,
            forceRefresh: force,
          }),
        ]);

        if (cancelled()) return;

        const activeUser = profileRes?.user ?? authService.getUser();
        setUser(activeUser);
        setEvents(evList);
        setLoadingEvents(false);

        const admin = authService.isGlobalAdmin(activeUser);
        if (admin && !force) {
          setLoadingUsers(true);
        }

        const ticketTask = (async () => {
          try {
            if (evList.length === 0) {
              if (!cancelled()) {
                setTicketSummaries({});
                setLoadingTickets(false);
              }
              return;
            }

            const entries = await mapWithConcurrency(
              evList,
              6,
              async (ev): Promise<[number, EventTicketSummary]> => {
                const list = await eventTicketService.getByEventId(ev.id, {
                  authenticated: true,
                  forceRefresh: force,
                });
                return [ev.id, summarizeTickets(list)];
              }
            );

            if (!cancelled()) {
              setTicketSummaries(Object.fromEntries(entries));
            }
          } finally {
            if (!cancelled()) {
              setLoadingTickets(false);
            }
          }
        })();

        const adminTask = admin
          ? (async () => {
              try {
                const [
                  userList,
                  catList,
                  ticketCatList,
                  singerList,
                  bandList,
                  venueList,
                ] = await Promise.all([
                  userService.getAll().catch(() => []),
                  categoryService.getAll().catch(() => []),
                  ticketCategoryService.getAll().catch(() => []),
                  singerService.getAll().catch(() => []),
                  bandService.getAll().catch(() => []),
                  venueService.getAll().catch(() => []),
                ]);

                if (cancelled()) return;
                setUsers(userList);
                setCategories(catList);
                setSingers(singerList);
                setBands(bandList);
                setVenues(venueList);
                setHasLoadedLookups(true);
                setMasterCounts({
                  venues: venueList.length,
                  eventCategories: catList.length,
                  ticketCategories: ticketCatList.length,
                  singers: singerList.length,
                  bands: bandList.length,
                });
              } finally {
                if (!cancelled()) {
                  setLoadingUsers(false);
                }
              }
            })()
          : Promise.resolve();

        await Promise.all([ticketTask, adminTask]);
      } catch (err) {
        if (!cancelled()) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load dashboard overview"
          );
          setLoadingEvents(false);
          setLoadingTickets(false);
          setLoadingUsers(false);
        }
      } finally {
        if (!cancelled()) {
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [cachedUser, cachedEvents] = await Promise.all([
        Promise.resolve(authService.getUser()),
        Promise.resolve(eventService.getCachedOrganizerEvents()),
      ]);

      if (cancelled) return;

      if (cachedUser) {
        setUser(cachedUser);
      }

      if (cachedEvents) {
        setEvents(cachedEvents);
        setLoadingEvents(false);

        const cachedSummaries: Record<number, EventTicketSummary> = {};
        let hasAllTicketsCached = cachedEvents.length > 0;

        for (const ev of cachedEvents) {
          const cachedTickets = eventTicketService.getCachedByEventId(ev.id, {
            authenticated: true,
          });
          if (cachedTickets) {
            cachedSummaries[ev.id] = summarizeTickets(cachedTickets);
          } else {
            hasAllTicketsCached = false;
          }
        }

        if (Object.keys(cachedSummaries).length > 0) {
          setTicketSummaries(cachedSummaries);
        }
        if (hasAllTicketsCached || cachedEvents.length === 0) {
          setLoadingTickets(false);
        }
      }

      await fetchDashboardData({ isCancelled: () => cancelled });
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchDashboardData]);

  const isAdmin = authService.isGlobalAdmin(user);

  const eventYears = useMemo(() => extractEventYears(events), [events]);

  const effectiveYear =
    selectedYear !== "all" && !eventYears.includes(selectedYear)
      ? "all"
      : selectedYear;

  const monthlyData = useMemo(
    () => buildMonthlyPerformance(events, ticketSummaries, effectiveYear),
    [events, ticketSummaries, effectiveYear]
  );

  const metrics = useMemo(() => {
    let totalSold = 0;
    let totalQuota = 0;
    let totalRevenue = 0;
    let totalTiers = 0;

    for (const ev of events) {
      const s = ticketSummaries[ev.id];
      if (!s) continue;
      totalSold += s.sold;
      totalQuota += s.quota;
      totalRevenue += s.revenue;
      totalTiers += s.tierCount;
    }

    const remainingQuota = Math.max(0, totalQuota - totalSold);
    const soldRate =
      totalQuota > 0 ? Math.round((totalSold / totalQuota) * 100) : 0;
    const openSalesCount = events.filter((ev) => ev.penjualan_dibuka).length;
    const activeEventCount = events.filter((ev) => {
      const status = ev.status.toLowerCase();
      return status === "upcoming" || status === "ongoing";
    }).length;
    const organizerUsersCount = users.filter(
      (u) => (u.role || "").trim().toLowerCase() === "organizer"
    ).length;
    const customerUsersCount = users.filter((u) => {
      const role = (u.role || "").trim().toLowerCase();
      return role !== "organizer" && role !== "admin" && role !== "superadmin";
    }).length;

    return {
      totalSold,
      totalQuota,
      remainingQuota,
      soldRate,
      totalRevenue,
      totalTiers,
      openSalesCount,
      activeEventCount,
      organizerUsersCount,
      customerUsersCount,
    };
  }, [events, ticketSummaries, users]);

  const kpiCards: KpiCardItem[] = useMemo(() => {
    const revValue =
      loadingTickets && metrics.totalRevenue === 0
        ? "..."
        : formatCompactRupiah(metrics.totalRevenue);

    const soldValue =
      loadingTickets && metrics.totalSold === 0
        ? "..."
        : metrics.totalSold.toLocaleString("en-US");

    const revenueCard: KpiCardItem = {
      id: "revenue",
      label: "Estimated Revenue",
      value: revValue,
      valueTitle: formatRupiah(metrics.totalRevenue),
      badgeText: `${metrics.totalTiers} ticket tiers`,
      badgeTone: "emerald",
      hint: "Calculated from sum of ticket price × tickets sold across visible events.",
      icon: (
        <svg
          className="w-[18px] h-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 2.2 5 1.8 5 4a2.5 2.5 0 0 1-5 0" />
          <line x1="12" y1="6" x2="12" y2="18" />
        </svg>
      ),
    };

    const ticketsSoldCard: KpiCardItem = {
      id: "tickets_sold",
      label: "Tickets Sold",
      value: soldValue,
      badgeText:
        metrics.totalQuota > 0
          ? `${metrics.soldRate}% of quota`
          : "No quota set",
      badgeTone: "blue",
      hint: "Total issued/sold tickets across all ticket tiers.",
      icon: (
        <svg
          className="w-[18px] h-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2" />
          <path d="M13 11v2" />
          <path d="M13 17v2" />
        </svg>
      ),
    };

    const eventsCard: KpiCardItem = {
      id: "events",
      label: isAdmin ? "Total Events" : "My Events",
      value: loadingEvents ? "..." : events.length.toLocaleString("en-US"),
      badgeText: `${metrics.openSalesCount} sales open`,
      badgeTone: metrics.openSalesCount > 0 ? "emerald" : "slate",
      hint: `${metrics.activeEventCount} upcoming/ongoing events.`,
      icon: (
        <svg
          className="w-[18px] h-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2.5" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      ),
    };

    if (isAdmin) {
      const organizerShare =
        users.length > 0
          ? Math.round((metrics.organizerUsersCount / users.length) * 100)
          : 0;

      const organizersCard: KpiCardItem = {
        id: "organizers",
        label: "Total Organizers",
        value:
          loadingUsers && users.length === 0
            ? "..."
            : metrics.organizerUsersCount.toLocaleString("en-US"),
        badgeText:
          users.length > 0 ? `${organizerShare}% of users` : "Organizer accounts",
        badgeTone: "emerald",
        hint: "Total registered event organizer accounts.",
        icon: (
          <svg
            className="w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 21h18" />
            <path d="M5 21V7l8-4v18" />
            <path d="M19 21V11l-6-4" />
            <path d="M9 9h.01" />
            <path d="M9 13h.01" />
            <path d="M9 17h.01" />
          </svg>
        ),
      };

      const usersCard: KpiCardItem = {
        id: "users",
        label: "Registered Users",
        value:
          loadingUsers && users.length === 0
            ? "..."
            : users.length.toLocaleString("en-US"),
        badgeText: `${metrics.customerUsersCount} customers`,
        badgeTone: "blue",
        hint: "Includes admins, superadmins, organizers, and customer accounts.",
        icon: (
          <svg
            className="w-[18px] h-[18px]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      };

      return [organizersCard, ticketsSoldCard, eventsCard, usersCard];
    }

    const remainingCard: KpiCardItem = {
      id: "remaining",
      label: "Remaining Quota",
      value:
        loadingTickets && metrics.totalQuota === 0
          ? "..."
          : metrics.remainingQuota.toLocaleString("en-US"),
      badgeText: `${metrics.totalQuota.toLocaleString("en-US")} total quota`,
      badgeTone: metrics.remainingQuota > 0 ? "amber" : "slate",
      hint: "Unsold ticket capacity remaining across your events.",
      icon: (
        <svg
          className="w-[18px] h-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      ),
    };

    return [revenueCard, ticketsSoldCard, remainingCard, eventsCard];
  }, [
    loadingTickets,
    loadingEvents,
    loadingUsers,
    metrics,
    events.length,
    users.length,
    isAdmin,
  ]);

  const donutConfig = useMemo<{
    title: string;
    subtitle: string;
    totalLabel: string;
    slices: DonutSlice[];
    loading: boolean;
  }>(() => {
    if (isAdmin) {
      return {
        title: "User Distribution",
        subtitle: "Account breakdown by system role",
        totalLabel: "Users",
        slices: buildUserRoleSlices(users),
        loading: loadingUsers && users.length === 0,
      };
    }

    return {
      title: "Ticket Quota",
      subtitle: "Sold vs. remaining capacity",
      totalLabel: "Total Quota",
      slices: [
        {
          id: "sold",
          label: "Tickets Sold",
          value: metrics.totalSold,
          color: "#1D63E8",
        },
        {
          id: "remaining",
          label: "Remaining Quota",
          value: metrics.remainingQuota,
          color: "#93C5FD",
        },
      ],
      loading: loadingTickets && metrics.totalQuota === 0,
    };
  }, [isAdmin, users, loadingUsers, metrics, loadingTickets]);

  const handleOpenEdit = async (ev: BackendEvent) => {
    setError(null);
    setSuccess(null);

    if (!hasLoadedLookups) {
      try {
        const [catList, singerList, bandList, venueList] = await Promise.all([
          categoryService.getAll(),
          singerService.getAll(),
          bandService.getAll(),
          venueService.getAll(),
        ]);
        setCategories(catList);
        setSingers(singerList);
        setBands(bandList);
        setVenues(venueList);
        setHasLoadedLookups(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load form options for editing"
        );
        return;
      }
    }

    setEditingEvent(ev);
  };

  const handleDeleteEvent = async (ev: BackendEvent) => {
    if (!window.confirm(`Delete event "${ev.nama_konser}"?`)) {
      return;
    }

    try {
      setDeletingId(ev.id);
      setError(null);
      setSuccess(null);
      await eventService.delete(ev.id);
      setSuccess(`Event "${ev.nama_konser}" has been deleted.`);
      await fetchDashboardData({ forceRefresh: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete event");
    } finally {
      setDeletingId(null);
    }
  };

  const masterQuickLinks = [
    {
      label: "Venues",
      count: masterCounts.venues,
      href: "/dashboard/venues",
    },
    {
      label: "Event Categories",
      count: masterCounts.eventCategories,
      href: "/dashboard/categories",
    },
    {
      label: "Ticket Categories",
      count: masterCounts.ticketCategories,
      href: "/dashboard/ticket-categories",
    },
    {
      label: "Singers",
      count: masterCounts.singers,
      href: "/dashboard/singers",
    },
    {
      label: "Bands",
      count: masterCounts.bands,
      href: "/dashboard/bands",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Dashboard
        </h1>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Row 1: 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.id}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-xl bg-[#EEF4FF] border border-blue-100 text-[#1D63E8] inline-flex items-center justify-center">
                {card.icon}
              </span>

              <span
                title={card.hint}
                aria-label={card.hint}
                className="w-6 h-6 rounded-full text-slate-300 hover:text-slate-500 inline-flex items-center justify-center cursor-help transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <div className="mt-1.5 flex items-end justify-between gap-2">
                <span
                  title={card.valueTitle}
                  className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums truncate"
                >
                  {card.value}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${BADGE_TONE_CLASSES[card.badgeTone]}`}
                >
                  {card.badgeText}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: Performance Analytics (8 cols) + Distribution Donut (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 flex flex-col">
          <PerformanceBarChart
            data={monthlyData}
            years={eventYears}
            selectedYear={effectiveYear}
            onYearChange={setSelectedYear}
            loading={loadingEvents && events.length === 0}
            refreshing={refreshing}
            onRefresh={() => void fetchDashboardData({ forceRefresh: true })}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <DistributionDonutCard
            title={donutConfig.title}
            subtitle={donutConfig.subtitle}
            totalLabel={donutConfig.totalLabel}
            slices={donutConfig.slices}
            loading={donutConfig.loading}
            refreshing={refreshing}
            onRefresh={() => void fetchDashboardData({ forceRefresh: true })}
          />
        </div>
      </div>

      {/* Row 3: Upcoming & Recent Events Table */}
      <OverviewEventsTable
        events={events}
        ticketSummaries={ticketSummaries}
        isAdmin={isAdmin}
        loading={loadingEvents && events.length === 0}
        loadingTickets={loadingTickets}
        deletingId={deletingId}
        onEditEvent={(ev) => void handleOpenEdit(ev)}
        onDeleteEvent={(ev) => void handleDeleteEvent(ev)}
      />

      {/* Row 4 (Admin Only): Compact Master Data Quick Strip */}
      {isAdmin && (
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Master Data
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {masterQuickLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 hover:bg-[#EEF4FF] hover:border-blue-200 text-xs font-medium text-slate-700 hover:text-[#1D63E8] transition"
              >
                <span>{item.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200/80 text-[11px] font-bold text-slate-800 tabular-nums">
                  {item.count}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Lazy Edit Modal */}
      {editingEvent && (
        <EventFormModal
          editingEvent={editingEvent}
          categories={categories}
          singers={singers}
          bands={bands}
          venues={venues}
          isGlobalAdmin={isAdmin}
          onClose={() => setEditingEvent(null)}
          onSaved={async (msg) => {
            setSuccess(msg);
            setEditingEvent(null);
            await fetchDashboardData({ forceRefresh: true });
          }}
        />
      )}
    </div>
  );
}
