"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { eventService } from "@/lib/event";
import { categoryService } from "@/lib/category";
import { ticketCategoryService } from "@/lib/ticketCategory";
import { singerService } from "@/lib/singer";
import { bandService } from "@/lib/band";

interface DashboardCounts {
  events: number;
  eventCategories: number;
  ticketCategories: number;
  singers: number;
  bands: number;
}

export default function DashboardPage() {
  const [counts, setCounts] = useState<DashboardCounts>({
    events: 0,
    eventCategories: 0,
    ticketCategories: 0,
    singers: 0,
    bands: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadSummary = async () => {
      try {
        const [events, eventCategories, ticketCategories, singers, bands] =
          await Promise.all([
            eventService.getAll(undefined, { authenticated: true }),
            categoryService.getAll(),
            ticketCategoryService.getAll(),
            singerService.getAll(),
            bandService.getAll(),
          ]);

        if (isMounted) {
          setCounts({
            events: events.length,
            eventCategories: eventCategories.length,
            ticketCategories: ticketCategories.length,
            singers: singers.length,
            bands: bands.length,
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

  const cards = [
    {
      title: "Events",
      count: counts.events,
      description:
        "Manage concerts, draft and published statuses, schedules, and performers.",
      href: "/dashboard/events",
    },
    {
      title: "Event Categories",
      count: counts.eventCategories,
      description: "Organize event categories and slugs for public browsing.",
      href: "/dashboard/categories",
    },
    {
      title: "Ticket Categories",
      count: counts.ticketCategories,
      description:
        "Manage master ticket tiers such as Early Bird, Presale, and VIP.",
      href: "/dashboard/ticket-categories",
    },
    {
      title: "Singers",
      count: counts.singers,
      description: "Maintain solo artist profiles featured across live events.",
      href: "/dashboard/singers",
    },
    {
      title: "Bands",
      count: counts.bands,
      description: "Maintain music bands, genres, and founding years.",
      href: "/dashboard/bands",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Overview of your FastTix events, categories, and performers.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition"
        >
          View Storefront
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {cards.map((item) => (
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
                  {loading ? "…" : item.count}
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
