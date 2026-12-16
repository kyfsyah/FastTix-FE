import type { EventTicket } from "./eventTicket";
import type { VenueArea } from "./venue";

export interface NormalizedCatArea {
  label: "CAT 1" | "CAT 2" | "CAT 3";
  rank: 1 | 2 | 3;
}

/**
 * Checks whether an internal ticket_categories.nama_kategori represents Regular/Reguler.
 */
export function isInternalRegularCategory(categoryName?: string | null): boolean {
  const normalized = (categoryName || "").trim().toLowerCase();
  return normalized === "regular" || normalized === "reguler";
}

/**
 * Normalizes a venue area name if it corresponds to CAT 1, CAT 2, or CAT 3.
 * Returns null for any other area name.
 */
export function normalizeCatArea(
  areaName?: string | null
): NormalizedCatArea | null {
  const normalized = (areaName || "").trim().replace(/\s+/g, " ");
  const match = /^CAT\s*([123])$/i.exec(normalized);
  if (!match) {
    return null;
  }
  const rank = Number(match[1]) as 1 | 2 | 3;
  return {
    label: `CAT ${rank}` as "CAT 1" | "CAT 2" | "CAT 3",
    rank,
  };
}

/**
 * Resolves the internal Regular / Reguler category record from TicketCategory master list.
 */
export function findInternalRegularCategory<
  T extends { id: number; nama_kategori: string },
>(categories: T[]): T | null {
  const exactReguler = categories.find(
    (c) => c.nama_kategori.trim().toLowerCase() === "reguler"
  );
  if (exactReguler) return exactReguler;
  return (
    categories.find((c) => isInternalRegularCategory(c.nama_kategori)) || null
  );
}

/**
 * Filters venue areas down to CAT 1, CAT 2, CAT 3 and sorts ascending (1 -> 2 -> 3).
 */
export function getCatVenueAreaOptions(areas: VenueArea[]): Array<{
  area: VenueArea;
  cat: NormalizedCatArea;
}> {
  return areas
    .map((area) => {
      const cat = normalizeCatArea(area.nama_area);
      return cat ? { area, cat } : null;
    })
    .filter(
      (item): item is { area: VenueArea; cat: NormalizedCatArea } =>
        item !== null
    )
    .sort((a, b) => {
      if (a.cat.rank !== b.cat.rank) {
        return a.cat.rank - b.cat.rank;
      }
      return a.area.id - b.area.id;
    });
}

/**
 * Sorts event tickets so CAT 1, CAT 2, CAT 3 appear first in numeric order.
 */
export function sortEventTicketsForDisplay(
  tickets: EventTicket[]
): EventTicket[] {
  return [...tickets].sort((a, b) => {
    const rankA = normalizeCatArea(a.venue_area?.nama_area)?.rank ?? 99;
    const rankB = normalizeCatArea(b.venue_area?.nama_area)?.rank ?? 99;
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return a.id - b.id;
  });
}

/**
 * Display title for an EventTicket row/modal ("CAT 1", "CAT 2", "CAT 3" when mapped).
 */
export function getEventTicketDisplayTitle(ticket: EventTicket): string {
  const cat = normalizeCatArea(ticket.venue_area?.nama_area);
  if (cat) {
    return cat.label;
  }
  return (
    ticket.venue_area?.nama_area ||
    ticket.kategori?.nama_kategori ||
    `Ticket #${ticket.id}`
  );
}

/**
 * Filters and sorts EventTicket items for customer purchase:
 * only areas CAT 1, CAT 2, CAT 3 belonging to internal category Regular/Reguler.
 */
export function getCustomerCatTickets(tickets: EventTicket[]): Array<{
  ticket: EventTicket;
  cat: NormalizedCatArea;
}> {
  return tickets
    .map((ticket) => {
      if (!isInternalRegularCategory(ticket.kategori?.nama_kategori)) {
        return null;
      }
      const cat = normalizeCatArea(ticket.venue_area?.nama_area);
      if (!cat) {
        return null;
      }
      return { ticket, cat };
    })
    .filter(
      (item): item is { ticket: EventTicket; cat: NormalizedCatArea } =>
        item !== null
    )
    .sort((a, b) => {
      if (a.cat.rank !== b.cat.rank) {
        return a.cat.rank - b.cat.rank;
      }
      return a.ticket.id - b.ticket.id;
    });
}

/**
 * Strips internal "Regular - " / "Reguler - " prefix from stored order/ticket names
 * so customers consistently see "CAT 1", "CAT 2", "CAT 3".
 */
export function formatCustomerTicketLabel(rawName?: string | null): string {
  const trimmed = (rawName || "").trim();
  if (!trimmed) {
    return "-";
  }

  const combinedMatch =
    /^(?:regular|reguler)\s*[-–—|:]\s*(CAT\s*[123])$/i.exec(trimmed);
  if (combinedMatch) {
    const cat = normalizeCatArea(combinedMatch[1]);
    return cat ? cat.label : combinedMatch[1].toUpperCase();
  }

  const directCat = normalizeCatArea(trimmed);
  if (directCat) {
    return directCat.label;
  }

  if (isInternalRegularCategory(trimmed)) {
    return "CAT";
  }

  return trimmed;
}
