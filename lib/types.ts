export type TemplateId = "standard" | "blank";

export interface RoomUser {
  userId: string;
  userName: string;
  userColor: string;
  isHost: boolean;
  hostToken?: string;
}

export interface BlockerInfo {
  id: string;
  userName: string;
  sectionTitle: string;
  note: string;
  createdAt: number;
}

export type CritiqueIssueType =
  | "KURANG_DATA"
  | "LOGIKA_LEMAH"
  | "GAYA_TIDAK_BAKU"
  | "BERTELE_TELE";

export interface CritiqueSuggestion {
  exactQuote: string;
  issueType: CritiqueIssueType;
  reason: string;
  suggestedRewrite: string;
}

export interface ActiveCritiquePopover {
  critiqueId: string;
  issueType: CritiqueIssueType;
  reason: string;
  suggestedRewrite: string;
  originalText: string;
  rect: {
    top: number;
    left: number;
    bottom: number;
  };
}

export type MutationActivityType =
  | "PENGETIKAN_LANGSUNG"
  | "TEMPEL_TEKS"
  | "REVISI_TEKS"
  | "REVISI_STANDAR_AI"
  | "BLOCKER_ALERT";

export interface MutationLogEntry {
  id: string;
  timestamp: number;
  sessionNumber: number;
  userId: string;
  userName: string;
  sectionTitle: string;
  activityType: MutationActivityType;
  detail: string;
}

export interface PresencePeer {
  clientId: number;
  userId: string;
  userName: string;
  userColor: string;
  isHost: boolean;
  isTyping: boolean;
  lastTypedAt: number;
}
