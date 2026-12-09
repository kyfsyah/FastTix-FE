"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

export interface TableActionMenuProps {
  label: string;
  disabled?: boolean;
  viewHref?: string;
  onView?: () => void;
  editHref?: string;
  onEdit?: () => void;
  editDisabled?: boolean;
  editDisabledTitle?: string;
  onDelete?: () => void;
  deleteDisabled?: boolean;
  deleteDisabledTitle?: string;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  right: number;
}

export default function TableActionMenu({
  label,
  disabled = false,
  viewHref,
  onView,
  editHref,
  onEdit,
  editDisabled = false,
  editDisabledTitle,
  onDelete,
  deleteDisabled = false,
  deleteDisabledTitle,
}: TableActionMenuProps) {
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isOpen = position !== null;

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setPosition(null);
    };

    const handleClose = () => setPosition(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPosition(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleClose);
    window.addEventListener("scroll", handleClose, true);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleClose);
      window.removeEventListener("scroll", handleClose, true);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (isOpen) {
      setPosition(null);
      return;
    }

    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 165;

    setPosition({
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${
          isOpen
            ? "bg-slate-100 text-slate-900"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        }`}
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {isOpen && position && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: "fixed",
            top: position.top,
            bottom: position.bottom,
            right: position.right,
          }}
          className="z-50 w-40 rounded-xl bg-white border border-slate-200/90 shadow-[0_10px_28px_rgba(15,23,42,0.12)] py-1.5 text-left"
        >
          {/* View */}
          {viewHref ? (
            <Link
              href={viewHref}
              role="menuitem"
              onClick={() => setPosition(null)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              <svg
                className="w-4 h-4 text-[#1D63E8] shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>View</span>
            </Link>
          ) : (
            <button
              type="button"
              role="menuitem"
              disabled={!onView}
              onClick={() => {
                setPosition(null);
                onView?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium transition text-left ${
                onView
                  ? "text-slate-700 hover:bg-slate-50 cursor-pointer"
                  : "text-slate-300 cursor-not-allowed"
              }`}
            >
              <svg
                className={`w-4 h-4 shrink-0 ${
                  onView ? "text-[#1D63E8]" : "text-slate-300"
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>View</span>
            </button>
          )}

          {/* Edit */}
          {!editDisabled && editHref ? (
            <Link
              href={editHref}
              role="menuitem"
              onClick={() => setPosition(null)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              <svg
                className="w-4 h-4 text-amber-500 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Edit</span>
            </Link>
          ) : (
            <button
              type="button"
              role="menuitem"
              disabled={editDisabled || !onEdit}
              title={editDisabled ? editDisabledTitle : undefined}
              onClick={() => {
                setPosition(null);
                onEdit?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium transition text-left ${
                !editDisabled && onEdit
                  ? "text-slate-700 hover:bg-slate-50 cursor-pointer"
                  : "text-slate-300 cursor-not-allowed"
              }`}
            >
              <svg
                className={`w-4 h-4 shrink-0 ${
                  !editDisabled && onEdit ? "text-amber-500" : "text-slate-300"
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Edit</span>
            </button>
          )}

          <div className="my-1 border-t border-slate-100" />

          {/* Delete */}
          <button
            type="button"
            role="menuitem"
            disabled={deleteDisabled || !onDelete}
            title={deleteDisabled ? deleteDisabledTitle : "Delete"}
            onClick={() => {
              setPosition(null);
              onDelete?.();
            }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium transition text-left ${
              !deleteDisabled && onDelete
                ? "text-rose-600 hover:bg-rose-50 cursor-pointer"
                : "text-slate-300 cursor-not-allowed"
            }`}
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
            <span>Delete</span>
          </button>
        </div>
      )}
    </>
  );
}
