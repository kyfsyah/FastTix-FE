import type { EventTicket } from "./eventTicket";
import type { TicketCategory as MasterTicketCategory } from "./ticketCategory";
import type { VenueArea } from "./venue";

export interface NormalizedCatArea {
  label: "CAT 1" | "CAT 2" | "CAT 3";
  rank: 1 | 2 | 3;
}

export interface CustomerTicketDisplayItem {
  ticket: EventTicket;
  displayName: string;
  description: string;
  venueAreaName?: string;
  venueAreaType?: string;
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
 * Returns non-Regular ticket categories (e.g. VIP, VVIP, Festival) while keeping their order predictable.
 */
export function getNonRegularTicketCategories(
  categories: MasterTicketCategory[]
): MasterTicketCategory[] {
  return categories
    .filter((c) => !isInternalRegularCategory(c.nama_kategori))
    .sort((a, b) => getNonRegularCategoryRank(a.nama_kategori) - getNonRegularCategoryRank(b.nama_kategori) || a.id - b.id);
}

function getNonRegularCategoryRank(name?: string | null): number {
  const norm = (name || "").trim().toLowerCase();
  if (norm === "vip") return 10;
  if (norm === "vvip") return 11;
  if (norm === "festival") return 12;
  return 20;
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
 * Finds the best matching venue area for a non-Regular category (e.g. VIP -> VIP area, VVIP -> VVIP area).
 * Prefers unused areas and avoids CAT 1-3 areas unless nothing else is available.
 */
export function findPreferredVenueAreaForCategory(
  categoryName: string,
  areas: VenueArea[],
  excludedAreaIds: Set<number> = new Set()
): VenueArea | null {
  const target = categoryName.trim().toLowerCase();
  const candidates = areas.filter(
    (a) => !excludedAreaIds.has(a.id) && !normalizeCatArea(a.nama_area)
  );

  const exactMatch = candidates.find(
    (a) => a.nama_area.trim().toLowerCase() === target
  );
  if (exactMatch) return exactMatch;

  const partialMatch = candidates.find((a) => {
    const areaLower = a.nama_area.trim().toLowerCase();
    return areaLower.includes(target) || target.includes(areaLower);
  });
  if (partialMatch) return partialMatch;

  return candidates[0] || null;
}

function getEventTicketSortRank(ticket: EventTicket): number {
  const catName = ticket.kategori?.nama_kategori;
  if (isInternalRegularCategory(catName)) {
    const catArea = normalizeCatArea(ticket.venue_area?.nama_area);
    return catArea ? catArea.rank : 4;
  }
  return getNonRegularCategoryRank(catName);
}

/**
 * Sorts event tickets cleanly: CAT 1 -> CAT 2 -> CAT 3 -> VIP -> VVIP -> others.
 */
export function sortEventTicketsForDisplay(
  tickets: EventTicket[]
): EventTicket[] {
  return [...tickets].sort((a, b) => {
    const rankA = getEventTicketSortRank(a);
    const rankB = getEventTicketSortRank(b);
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return a.id - b.id;
  });
}

/**
 * Display title for an EventTicket row/modal in Organizer dashboard:
 * - Regular/Reguler split by area -> "CAT 1", "CAT 2", "CAT 3"
 * - VIP / VVIP / others -> category name ("VIP", "VVIP", ...)
 */
export function getEventTicketDisplayTitle(ticket: EventTicket): string {
  if (isInternalRegularCategory(ticket.kategori?.nama_kategori)) {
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
  return (
    ticket.kategori?.nama_kategori ||
    ticket.venue_area?.nama_area ||
    `Ticket #${ticket.id}`
  );
}

/**
 * Maps EventTicket items for Customer purchase:
 * - Internal Regular/Reguler is split into CAT 1, CAT 2, CAT 3 (hiding the "Regular" label).
 * - Other categories (VIP, VVIP, Festival, etc.) remain visible with their own names.
 */
export function getCustomerSelectableTickets(
  tickets: EventTicket[]
): CustomerTicketDisplayItem[] {
  return sortEventTicketsForDisplay(tickets).map((ticket) => {
    const isRegular = isInternalRegularCategory(ticket.kategori?.nama_kategori);
    const catArea = normalizeCatArea(ticket.venue_area?.nama_area);

    if (isRegular) {
      const displayName = catArea
        ? catArea.label
        : ticket.venue_area?.nama_area || `Tiket #${ticket.id}`;
      return {
        ticket,
        displayName,
        description: "",
        venueAreaName: undefined,
        venueAreaType: ticket.venue_area?.tipe,
      };
    }

    const displayName =
      ticket.kategori?.nama_kategori || `Tiket #${ticket.id}`;
    const rawAreaName = ticket.venue_area?.nama_area?.trim();
    const isDuplicateAreaLabel =
      rawAreaName &&
      rawAreaName.toLowerCase() === displayName.trim().toLowerCase();

    return {
      ticket,
      displayName,
      description: ticket.kategori?.deskripsi || "",
      venueAreaName: isDuplicateAreaLabel ? undefined : rawAreaName,
      venueAreaType: ticket.venue_area?.tipe,
    };
  });
}

/**
 * Formats stored order/ticket names for customer display:
 * - "Regular - CAT 1" / "Reguler - CAT 2" -> "CAT 1" / "CAT 2"
 * - "VIP - VIP" / "VVIP - VVIP" -> "VIP" / "VVIP"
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

  const parts = trimmed.split(/\s*[-–—|:]\s*/);
  if (
    parts.length === 2 &&
    parts[0].trim().toLowerCase() === parts[1].trim().toLowerCase()
  ) {
    return parts[0].trim();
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
