import type {
  CritiqueIssueType,
  MutationActivityType,
  MutationLogEntry,
} from "./types";

const PRESENCE_COLORS = [
  "#4f46e5", // indigo-600
  "#0284c7", // sky-600
  "#059669", // emerald-600
  "#d97706", // amber-600
  "#e11d48", // rose-600
  "#7c3aed", // violet-600
  "#0d9488", // teal-600
  "#ea580c", // orange-600
];

export function pickUserColor(seed?: string): string {
  if (!seed) {
    return PRESENCE_COLORS[Math.floor(Math.random() * PRESENCE_COLORS.length)];
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PRESENCE_COLORS[hash % PRESENCE_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatTimeWIB(timestamp: number): string {
  try {
    const date = new Date(timestamp);
    const formatted = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
    return `${formatted} WIB`;
  } catch {
    return new Date(timestamp).toISOString();
  }
}

export function formatDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}j ${minutes}m ${seconds}d`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}d`;
  }
  return `${seconds}d`;
}

export async function computeIntegrityHash(payload: {
  roomId: string;
  roomTitle: string;
  sessionNumber: number;
  logs: MutationLogEntry[];
  documentText: string;
}): Promise<string> {
  const canonical = JSON.stringify({
    roomId: payload.roomId,
    roomTitle: payload.roomTitle,
    sessionNumber: payload.sessionNumber,
    documentText: payload.documentText,
    logs: payload.logs.map((l) => ({
      id: l.id,
      timestamp: l.timestamp,
      sessionNumber: l.sessionNumber,
      userName: l.userName,
      sectionTitle: l.sectionTitle,
      activityType: l.activityType,
      detail: l.detail,
    })),
  });

  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(canonical);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  return "unavailable-in-insecure-context";
}

export const ACTIVITY_BADGE_MAP: Record<
  MutationActivityType,
  { label: string; className: string }
> = {
  PENGETIKAN_LANGSUNG: {
    label: "PENGETIKAN_LANGSUNG",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  TEMPEL_TEKS: {
    label: "TEMPEL_TEKS",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  REVISI_TEKS: {
    label: "REVISI_TEKS",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  REVISI_STANDAR_AI: {
    label: "REVISI_STANDAR_AI",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  BLOCKER_ALERT: {
    label: "BLOCKER_ALERT",
    className: "bg-orange-50 text-orange-700 border-orange-200",
  },
};

export const ISSUE_TYPE_META: Record<
  CritiqueIssueType,
  {
    label: string;
    severity: "red" | "yellow";
    badgeClass: string;
  }
> = {
  KURANG_DATA: {
    label: "KURANG DATA",
    severity: "red",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  LOGIKA_LEMAH: {
    label: "LOGIKA LEMAH",
    severity: "red",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  GAYA_TIDAK_BAKU: {
    label: "GAYA TIDAK BAKU",
    severity: "yellow",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  BERTELE_TELE: {
    label: "BERTELE-TELE",
    severity: "yellow",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
};
