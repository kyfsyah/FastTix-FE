"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { eventService } from "@/lib/event";
import { categoryService } from "@/lib/category";
import { ticketCategoryService } from "@/lib/ticketCategory";
import { singerService } from "@/lib/singer";
import { bandService } from "@/lib/band";
import { venueService } from "@/lib/venue";

interface DashboardCounts {
  events: number;
  eventCategories: number;
  ticketCategories: number;
  singers: number;
  bands: number;
  venues: number;
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [counts, setCounts] = useState<DashboardCounts>({
    events: 0,
    eventCategories: 0,
    ticketCategories: 0,
    singers: 0,
    bands: 0,
    venues: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadSummary = async () => {
      try {
        const cachedUser = authService.getUser();
        const profileRes = await authService.getProfile().catch(() => null);
        const activeUser = profileRes?.user ?? cachedUser;

        if (isMounted) {
          setUser(activeUser);
        }

        const isAdmin = authService.isGlobalAdmin(activeUser);

        if (!isAdmin) {
          const events = await eventService.getOrganizerEvents();
          if (isMounted) {
            setCounts((prev) => ({
              ...prev,
              events: events.length,
            }));
          }
          return;
        }

        const [
          events,
          eventCategories,
          ticketCategories,
          singers,
          bands,
          venues,
        ] = await Promise.all([
          eventService.getOrganizerEvents(),
          categoryService.getAll(),
          ticketCategoryService.getAll(),
          singerService.getAll(),
          bandService.getAll(),
          venueService.getAll(),
        ]);

        if (isMounted) {
          setCounts({
            events: events.length,
            eventCategories: eventCategories.length,
            ticketCategories: ticketCategories.length,
            singers: singers.length,
            bands: bands.length,
            venues: venues.length,
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  const isAdmin = authService.isGlobalAdmin(user);

  const cards = [
    {
      title: "Events",
      count: counts.events,
      description:
        "Manage concerts, draft and published statuses, schedules, tickets, and performers.",
      href: "/dashboard/events",
      adminOnly: false,
    },
    {
      title: "Venues",
      count: counts.venues,
      description:
        "Configure event venues, standing/seating areas, capacities, and seat maps.",
      href: "/dashboard/venues",
      adminOnly: true,
    },
    {
      title: "Event Categories",
      count: counts.eventCategories,
      description: "Organize event categories and slugs for public browsing.",
      href: "/dashboard/categories",
      adminOnly: true,
    },
    {
      title: "Ticket Categories",
      count: counts.ticketCategories,
      description:
        "Manage master ticket tiers such as Early Bird, Presale, and VIP.",
      href: "/dashboard/ticket-categories",
      adminOnly: true,
    },
    {
      title: "Singers",
      count: counts.singers,
      description: "Maintain solo artist profiles featured across live events.",
      href: "/dashboard/singers",
      adminOnly: true,
    },
    {
      title: "Bands",
      count: counts.bands,
      description: "Maintain music bands, genres, and founding years.",
      href: "/dashboard/bands",
      adminOnly: true,
    },
  ].filter((card) => isAdmin || !card.adminOnly);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">
          Overview of your FastTix events, venues, categories, and performers.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading
          ? [1, 2, 3].map((item) => (
              <div
                key={item}
                className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-28 rounded bg-slate-100 animate-pulse" />
                  <div className="h-6 w-8 rounded bg-slate-100 animate-pulse" />
                </div>
                <div className="h-3 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-3 w-2/3 rounded bg-slate-100 animate-pulse" />
                <div className="h-3 w-16 rounded bg-slate-100 animate-pulse pt-2" />
              </div>
            ))
          : cards.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-[#1D63E8]/30 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[#1D63E8]">
                      {item.title}
                    </h2>
                    <span className="text-xl font-extrabold text-slate-900">
                      {item.count}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <span className="mt-4 text-xs font-semibold text-[#1D63E8]">
                  Manage →
                </span>
              </Link>
            ))}
      </div>
    </div>
  );
}
