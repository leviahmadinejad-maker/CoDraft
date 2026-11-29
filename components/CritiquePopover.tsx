"use client";

import { useEffect, useRef } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { ISSUE_TYPE_META } from "@/lib/utils";
import type { ActiveCritiquePopover } from "@/lib/types";

interface CritiquePopoverProps {
  popover: ActiveCritiquePopover | null;
  disabled: boolean;
  onApply: (popover: ActiveCritiquePopover) => void;
  onDismiss: (critiqueId: string) => void;
  onClose: () => void;
}

export function CritiquePopover({
  popover,
  disabled,
  onApply,
  onDismiss,
  onClose,
}: CritiquePopoverProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popover) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (cardRef.current?.contains(target)) return;
      if (target.closest("mark[data-critique-id]")) return;
      onClose();
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [popover, onClose]);

  if (!popover) return null;

  const meta =
    ISSUE_TYPE_META[popover.issueType] || ISSUE_TYPE_META.KURANG_DATA;

  const viewportWidth =
    typeof window !== "undefined" ? window.innerWidth : 1024;
  const maxCardWidth = 360;
  const clampedLeft = Math.min(
    Math.max(16, popover.rect.left),
    Math.max(16, viewportWidth - maxCardWidth - 16)
  );
  const topPosition = popover.rect.bottom + 8;

  return (
    <div
      ref={cardRef}
      style={{ top: `${topPosition}px`, left: `${clampedLeft}px` }}
      className="no-print fixed z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_12px_36px_rgba(15,23,42,0.16)]"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Tutup"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mb-2.5 text-xs font-medium leading-snug text-slate-700">
        {popover.reason}
      </p>

      <div className="mb-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2.5">
        <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
          <Sparkles className="h-3 w-3" />
          <span>Saran Standar Proposal:</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-800">
          {popover.suggestedRewrite}
        </p>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDismiss(popover.critiqueId)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
        >
          Abaikan
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onApply(popover)}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Terapkan</span>
        </button>
      </div>
    </div>
  );
}
