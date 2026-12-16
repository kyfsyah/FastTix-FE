"use client";

import React, { useMemo, useState } from "react";
import {
  DonutSlice,
  MonthlyAnalyticsPoint,
  formatCompactRupiah,
  formatRupiah,
} from "./dashboardOverviewUtils";

interface PerformanceBarChartProps {
  data: MonthlyAnalyticsPoint[];
  years: string[];
  selectedYear: string;
  onYearChange: (year: string) => void;
  loading?: boolean;
  refreshing?: boolean;
  onRefresh: () => void;
}

function computeNiceAxisMax(rawMax: number): number {
  if (rawMax <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const residual = rawMax / magnitude;
  let niceFactor = 10;
  if (residual <= 1) niceFactor = 1;
  else if (residual <= 2) niceFactor = 2;
  else if (residual <= 2.5) niceFactor = 2.5;
  else if (residual <= 5) niceFactor = 5;
  const candidate = niceFactor * magnitude;
  return Math.max(4, Math.ceil(candidate / 4) * 4);
}

export function PerformanceBarChart({
  data,
  years,
  selectedYear,
  onYearChange,
  loading = false,
  refreshing = false,
  onRefresh,
}: PerformanceBarChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const summary = useMemo(() => {
    let totalEvents = 0;
    let totalSold = 0;
    let totalQuota = 0;
    let totalRevenue = 0;
    let monthsWithActivity = 0;
    let peak = 0;

    for (const point of data) {
      totalEvents += point.events;
      totalSold += point.sold;
      totalQuota += point.quota;
      totalRevenue += point.revenue;
      if (point.events > 0 || point.sold > 0 || point.quota > 0) {
        monthsWithActivity += 1;
      }
      peak = Math.max(peak, point.sold, point.quota);
    }

    const avgSold =
      monthsWithActivity > 0 ? Math.round(totalSold / monthsWithActivity) : 0;
    const axisMax = computeNiceAxisMax(peak);
    const ticks = [
      axisMax,
      Math.round((axisMax * 3) / 4),
      Math.round(axisMax / 2),
      Math.round(axisMax / 4),
      0,
    ];

    return {
      totalEvents,
      totalSold,
      totalQuota,
      totalRevenue,
      avgSold,
      axisMax,
      ticks,
    };
  }, [data]);

  const activePoint =
    hoveredMonth !== null
      ? data.find((d) => d.monthIndex === hoveredMonth) || null
      : null;

  const avgPercent =
    summary.axisMax > 0
      ? Math.min(100, Math.max(0, (summary.avgSold / summary.axisMax) * 100))
      : 0;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 flex flex-col flex-1">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            Events &amp; Ticket Performance
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monthly comparison of tickets sold vs. total quota by event date
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter analytics by year"
            value={selectedYear}
            onChange={(e) => onYearChange(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1D63E8]/25 focus:border-[#1D63E8] cursor-pointer"
          >
            <option value="all">All Years</option>
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Refresh dashboard metrics"
            aria-label="Refresh dashboard metrics"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50"
          >
            <svg
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </button>
        </div>
      </div>

      {/* KPI Summary & Legend Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {summary.totalSold.toLocaleString("en-US")}
          </span>
          <span className="text-xs font-medium text-slate-500">
            tickets sold across{" "}
            <span className="font-semibold text-slate-700">
              {summary.totalEvents}
            </span>{" "}
            {summary.totalEvents === 1 ? "event" : "events"}
          </span>
          {summary.totalRevenue > 0 && (
            <span
              title={formatRupiah(summary.totalRevenue)}
              className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold"
            >
              Est. {formatCompactRupiah(summary.totalRevenue)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1D63E8]" />
            Tickets Sold
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 border border-slate-300/70" />
            Total Quota
          </span>
        </div>
      </div>

      {/* Bar Chart Canvas */}
      <div className="mt-5 relative flex-1 min-h-[240px]">
        {loading ? (
          <div className="h-[225px] flex items-end gap-3 pt-6 pb-6 px-8 animate-pulse">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="flex-1 flex items-end justify-center gap-1 h-full">
                <div
                  className="w-2.5 rounded-t-full bg-blue-100"
                  style={{ height: `${28 + ((idx * 17) % 55)}%` }}
                />
                <div
                  className="w-2.5 rounded-t-full bg-slate-100"
                  style={{ height: `${45 + ((idx * 23) % 45)}%` }}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-[230px]">
            {/* Y-Axis Labels */}
            <div className="w-11 pr-2.5 flex flex-col justify-between text-right text-[11px] font-medium text-slate-400 tabular-nums pb-6 select-none">
              {summary.ticks.map((tick, idx) => (
                <span key={`${tick}-${idx}`} className="leading-none">
                  {tick >= 1000
                    ? `${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}k`
                    : tick}
                </span>
              ))}
            </div>

            {/* Plot Area */}
            <div className="relative flex-1 flex flex-col">
              <div className="relative flex-1 border-b border-slate-200/90">
                {/* Horizontal Gridlines */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                  {summary.ticks.map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-full ${
                        idx === summary.ticks.length - 1
                          ? "border-b-0"
                          : "border-t border-dashed border-slate-100"
                      }`}
                    />
                  ))}
                </div>

                {/* Average Line */}
                {summary.avgSold > 0 && (
                  <div
                    className="absolute left-0 right-0 border-t border-dashed border-slate-400/70 pointer-events-none z-10 flex items-center"
                    style={{ bottom: `${avgPercent}%` }}
                  >
                    <span className="-translate-y-1/2 -ml-1 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold shadow-xs">
                      Avg
                    </span>
                  </div>
                )}

                {/* Empty overlay when no activity */}
                {summary.totalEvents === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                    <span className="px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-500">
                      No events scheduled for this period yet
                    </span>
                  </div>
                )}

                {/* 12 Paired Columns */}
                <div className="relative z-10 h-full grid grid-cols-12 gap-1 sm:gap-1.5 items-end px-1">
                  {data.map((point) => {
                    const soldPct =
                      summary.axisMax > 0
                        ? (point.sold / summary.axisMax) * 100
                        : 0;
                    const quotaPct =
                      summary.axisMax > 0
                        ? (point.quota / summary.axisMax) * 100
                        : 0;
                    const isHovered = hoveredMonth === point.monthIndex;

                    return (
                      <div
                        key={point.label}
                        tabIndex={0}
                        onMouseEnter={() => setHoveredMonth(point.monthIndex)}
                        onMouseLeave={() => setHoveredMonth(null)}
                        onFocus={() => setHoveredMonth(point.monthIndex)}
                        onBlur={() => setHoveredMonth(null)}
                        className={`relative h-full flex items-end justify-center gap-1 rounded-t-lg transition-colors outline-none cursor-pointer ${
                          isHovered ? "bg-blue-50/50" : "hover:bg-slate-50/70"
                        }`}
                      >
                        <div
                          className={`w-2 sm:w-2.5 rounded-t-full transition-all duration-300 ${
                            isHovered
                              ? "bg-[#152D9C]"
                              : "bg-gradient-to-t from-[#152D9C] to-[#1D63E8]"
                          }`}
                          style={{
                            height:
                              point.sold > 0
                                ? `${Math.max(4, Math.min(100, soldPct))}%`
                                : "3px",
                            opacity: point.sold > 0 ? 1 : 0.35,
                          }}
                        />
                        <div
                          className={`w-2 sm:w-2.5 rounded-t-full transition-all duration-300 ${
                            isHovered ? "bg-slate-300" : "bg-slate-200/90"
                          }`}
                          style={{
                            height:
                              point.quota > 0
                                ? `${Math.max(4, Math.min(100, quotaPct))}%`
                                : "3px",
                            opacity: point.quota > 0 ? 1 : 0.45,
                          }}
                        />

                        {/* Floating Tooltip */}
                        {isHovered && activePoint && (
                          <div
                            className={`absolute bottom-[68%] z-30 w-44 rounded-xl bg-white border border-slate-200/90 shadow-[0_10px_28px_rgba(15,23,42,0.12)] p-3 text-left pointer-events-none ${
                              point.monthIndex >= 8
                                ? "right-0"
                                : point.monthIndex <= 2
                                  ? "left-0"
                                  : "left-1/2 -translate-x-1/2"
                            }`}
                          >
                            <p className="text-xs font-bold text-slate-900 pb-1.5 border-b border-slate-100">
                              {activePoint.label}{" "}
                              {selectedYear === "all" ? "(All Years)" : selectedYear}
                            </p>
                            <div className="mt-1.5 space-y-1 text-[11px]">
                              <div className="flex items-center justify-between text-slate-500">
                                <span>Total Events</span>
                                <span className="font-bold text-slate-800 tabular-nums">
                                  {activePoint.events}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-slate-500">
                                <span>Tickets Sold</span>
                                <span className="font-bold text-[#1D63E8] tabular-nums">
                                  {activePoint.sold.toLocaleString("en-US")}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-slate-500">
                                <span>Total Quota</span>
                                <span className="font-semibold text-slate-700 tabular-nums">
                                  {activePoint.quota.toLocaleString("en-US")}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-slate-500 pt-0.5 border-t border-slate-100">
                                <span>Est. Revenue</span>
                                <span className="font-bold text-emerald-700 tabular-nums">
                                  {formatCompactRupiah(activePoint.revenue)}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* X-Axis Labels */}
              <div className="h-6 grid grid-cols-12 gap-1 px-1 items-end">
                {data.map((point) => {
                  const isHovered = hoveredMonth === point.monthIndex;
                  return (
                    <span
                      key={point.label}
                      className={`text-center text-[11px] transition-colors select-none ${
                        isHovered
                          ? "font-bold text-slate-900"
                          : "font-medium text-slate-400"
                      }`}
                    >
                      {point.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

interface DistributionDonutCardProps {
  title: string;
  subtitle?: string;
  totalLabel: string;
  slices: DonutSlice[];
  loading?: boolean;
  refreshing?: boolean;
  onRefresh: () => void;
}

export function DistributionDonutCard({
  title,
  subtitle,
  totalLabel,
  slices,
  loading = false,
  refreshing = false,
  onRefresh,
}: DistributionDonutCardProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const totalValue = useMemo(
    () => slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0),
    [slices]
  );

  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (totalValue <= 0) return [];
    const nonZeroCount = slices.filter((s) => s.value > 0).length;
    const gap = nonZeroCount > 1 ? 3.5 : 0;

    let offset = 0;
    return slices.map((slice) => {
      const value = Math.max(0, slice.value);
      const rawLength = (value / totalValue) * circumference;
      const drawLength = value > 0 ? Math.max(2, rawLength - gap) : 0;
      const segment = {
        ...slice,
        percent: Math.round((value / totalValue) * 100),
        drawLength,
        dashOffset: -offset,
      };
      offset += rawLength;
      return segment;
    });
  }, [slices, totalValue, circumference]);

  const activeSlice = hoveredId
    ? segments.find((s) => s.id === hoveredId) || null
    : null;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 flex flex-col justify-between flex-1">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title="Refresh distribution"
          aria-label={`Refresh ${title}`}
          className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <svg
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>
      </div>

      {/* Donut Chart */}
      {loading ? (
        <div className="my-6 flex items-center justify-center">
          <div className="w-40 h-40 rounded-full border-[18px] border-slate-100 animate-pulse" />
        </div>
      ) : (
        <div className="relative my-4 flex items-center justify-center">
          <svg
            viewBox="0 0 180 180"
            className="w-44 h-44 -rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => {
              if (seg.drawLength <= 0) return null;
              const isHighlighted = hoveredId === seg.id;
              const isDimmed = hoveredId !== null && !isHighlighted;
              return (
                <circle
                  key={seg.id}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHighlighted ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={`${seg.drawLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-200 cursor-pointer"
                  style={{ opacity: isDimmed ? 0.4 : 1 }}
                  onMouseEnter={() => setHoveredId(seg.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              );
            })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-8">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {(activeSlice ? activeSlice.value : totalValue).toLocaleString(
                "en-US"
              )}
            </span>
            <span className="text-[11px] font-medium text-slate-400 mt-0.5 truncate max-w-[100px]">
              {activeSlice ? activeSlice.label : totalLabel}
            </span>
          </div>
        </div>
      )}

      {/* Legend Rows */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        {slices.map((slice) => {
          const percent =
            totalValue > 0 ? Math.round((slice.value / totalValue) * 100) : 0;
          const isHovered = hoveredId === slice.id;

          return (
            <div
              key={slice.id}
              onMouseEnter={() => setHoveredId(slice.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs transition-colors cursor-default ${
                isHovered ? "bg-slate-50" : ""
              }`}
            >
              <span className="flex items-center gap-2 text-slate-600 font-medium min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.label}</span>
              </span>
              <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                {percent}%{" "}
                <span className="text-slate-400 font-medium">
                  ({slice.value})
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
