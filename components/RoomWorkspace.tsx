"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as Y from "yjs";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileBarChart2,
  FileText,
  Link2,
  Lock,
  MessageCircle,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { LocalCollabProvider } from "@/lib/realtime";
import { getInitials } from "@/lib/utils";
import type {
  BlockerInfo,
  CritiqueSuggestion,
  MutationActivityType,
  MutationLogEntry,
  PresencePeer,
  RoomUser,
} from "@/lib/types";
import { JoinModal } from "./JoinModal";
import { BlockerModal } from "./BlockerModal";
import { TiptapEditor, type TiptapEditorHandle } from "./TiptapEditor";
import { MutationReportModal } from "./MutationReportModal";
import { PrintDocumentAppendix } from "./PrintDocumentAppendix";

interface RoomWorkspaceProps {
  roomId: string;
}

export function RoomWorkspace({ roomId }: RoomWorkspaceProps) {
  const [user, setUser] = useState<RoomUser | null>(null);
  const [userChecked, setUserChecked] = useState(false);

  const ydoc = useMemo(() => new Y.Doc(), []);
  const [provider, setProvider] = useState<LocalCollabProvider | null>(null);

  // Synced roomState
  const [roomTitle, setRoomTitle] = useState("Proposal CoDraft");
  const [isSessionActive, setIsSessionActive] = useState(true);
  const [sessionNumber, setSessionNumber] = useState(1);
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(() =>
    Date.now()
  );
  const [lastActivityAt, setLastActivityAt] = useState<number>(() =>
    Date.now()
  );
  const [activeBlocker, setActiveBlocker] = useState<BlockerInfo | null>(null);
  const [mutationLogs, setMutationLogs] = useState<MutationLogEntry[]>([]);
  const [peers, setPeers] = useState<PresencePeer[]>([]);

  // UI state
  const [currentSection, setCurrentSection] = useState("Pembuka Dokumen");
  const [docSnapshot, setDocSnapshot] = useState({ text: "", html: "" });
  const [isCritiqueLoading, setIsCritiqueLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isBlockerModalOpen, setIsBlockerModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const editorRef = useRef<TiptapEditorHandle | null>(null);
  const lastTouchRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // 1. Load active tab user from sessionStorage
  useEffect(() => {
    try {
      const rawSession = sessionStorage.getItem(`codraft_user_${roomId}`);
      if (rawSession) {
        const parsed = JSON.parse(rawSession) as RoomUser;
        if (parsed?.userId && parsed?.userName) {
          setUser(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setUserChecked(true);
    }
  }, [roomId]);

  // 2. Initialize LocalCollabProvider (y-indexeddb + BroadcastChannel)
  useEffect(() => {
    const collab = new LocalCollabProvider(roomId, ydoc);
    const roomStateMap = ydoc.getMap<unknown>("roomState");
    const mutationArray = ydoc.getArray<MutationLogEntry>("mutationLogs");

    const syncRoomState = () => {
      const title = roomStateMap.get("roomTitle");
      if (typeof title === "string" && title.trim()) {
        setRoomTitle(title);
      }
      const active = roomStateMap.get("isSessionActive");
      if (typeof active === "boolean") {
        setIsSessionActive(active);
      }
      const sessNum = roomStateMap.get("sessionNumber");
      if (typeof sessNum === "number") {
        setSessionNumber(sessNum);
      }
      const started = roomStateMap.get("sessionStartedAt");
      if (typeof started === "number") {
        setSessionStartedAt(started);
      }
      const lastAct = roomStateMap.get("lastActivityAt");
      if (typeof lastAct === "number") {
        setLastActivityAt(lastAct);
      }
      const blocker = roomStateMap.get("activeBlocker");
      setActiveBlocker((blocker as BlockerInfo | null) ?? null);
    };

    const syncMutations = () => {
      setMutationLogs(mutationArray.toArray());
    };

    roomStateMap.observe(syncRoomState);
    mutationArray.observe(syncMutations);

    const unsubscribeSync = collab.onSync((synced) => {
      if (!synced) return;

      // Ensure room metadata defaults exist once synced
      let initTitle = "";
      try {
        const rawInit = localStorage.getItem(`codraft_init_${roomId}`);
        if (rawInit) {
          const parsed = JSON.parse(rawInit) as { roomTitle?: string };
          initTitle = parsed.roomTitle?.trim() || "";
        }
      } catch {
        // Ignore
      }

      if (!roomStateMap.has("isSessionActive")) {
        ydoc.transact(() => {
          if (initTitle && !roomStateMap.has("roomTitle")) {
            roomStateMap.set("roomTitle", initTitle);
          }
          if (!roomStateMap.has("isSessionActive")) {
            roomStateMap.set("isSessionActive", true);
          }
          if (!roomStateMap.has("sessionNumber")) {
            roomStateMap.set("sessionNumber", 1);
          }
          if (!roomStateMap.has("sessionStartedAt")) {
            roomStateMap.set("sessionStartedAt", Date.now());
          }
          if (!roomStateMap.has("lastActivityAt")) {
            roomStateMap.set("lastActivityAt", Date.now());
          }
          if (!roomStateMap.has("activeBlocker")) {
            roomStateMap.set("activeBlocker", null);
          }
        });
      }

      syncRoomState();
      syncMutations();
    });

    const syncAwareness = () => {
      const states = collab.awareness.getStates();
      const activePeers: PresencePeer[] = [];
      states.forEach((state, clientId) => {
        if (state?.user?.userName) {
          activePeers.push({
            clientId,
            userId: state.user.userId || String(clientId),
            userName: state.user.userName,
            userColor: state.user.userColor || "#4f46e5",
            isHost: Boolean(state.user.isHost),
            isTyping: Boolean(state.isTyping),
            lastTypedAt: Number(state.lastTypedAt || 0),
          });
        }
      });
      setPeers(activePeers);
    };

    collab.awareness.on("change", syncAwareness);
    syncRoomState();
    syncMutations();
    setProvider(collab);

    return () => {
      unsubscribeSync();
      roomStateMap.unobserve(syncRoomState);
      mutationArray.unobserve(syncMutations);
      collab.awareness.off("change", syncAwareness);
      collab.destroy();
    };
  }, [roomId, ydoc]);

  // 3. Publish local awareness state once user enters
  useEffect(() => {
    if (!provider || !user) return;
    provider.awareness.setLocalStateField("user", {
      userId: user.userId,
      userName: user.userName,
      userColor: user.userColor,
      isHost: user.isHost,
    });
    provider.awareness.setLocalStateField("isTyping", false);
  }, [provider, user]);

  const touchActivity = useCallback(() => {
    const now = Date.now();
    if (now - lastTouchRef.current < 3000) return;
    lastTouchRef.current = now;
    ydoc.getMap<unknown>("roomState").set("lastActivityAt", now);
  }, [ydoc]);

  const appendMutationLog = useCallback(
    (entry: {
      activityType: MutationActivityType;
      sectionTitle: string;
      detail: string;
    }) => {
      if (!user) return;
      const roomStateMap = ydoc.getMap<unknown>("roomState");
      const currentSession = Number(roomStateMap.get("sessionNumber") || 1);
      const now = Date.now();

      const logItem: MutationLogEntry = {
        id: crypto.randomUUID(),
        timestamp: now,
        sessionNumber: currentSession,
        userId: user.userId,
        userName: user.userName,
        sectionTitle: entry.sectionTitle || "Pembuka Dokumen",
        activityType: entry.activityType,
        detail: entry.detail,
      };

      ydoc.transact(() => {
        ydoc.getArray<MutationLogEntry>("mutationLogs").push([logItem]);
        roomStateMap.set("lastActivityAt", now);
      });
    },
    [user, ydoc]
  );

  const handleTypingChange = useCallback(
    (isTyping: boolean) => {
      if (!provider) return;
      provider.awareness.setLocalStateField("isTyping", isTyping);
      if (isTyping) {
        provider.awareness.setLocalStateField("lastTypedAt", Date.now());
      }
    },
    [provider]
  );

  // Trigger AI Dosen Penguji inline highlights
  const handleRunDosenPenguji = async () => {
    if (!user || !isSessionActive || isCritiqueLoading || !editorRef.current) {
      return;
    }

    editorRef.current.flushMutations();
    const documentText = editorRef.current.getText();
    if (documentText.trim().length < 15) {
      showToast("Tulis minimal beberapa kalimat di kertas A4.");
      return;
    }

    setIsCritiqueLoading(true);
    try {
      const res = await fetch("/api/critique", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomTitle,
          documentText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memanggil Dosen Penguji.");
      }

      const suggestions = (data.critiques || []) as CritiqueSuggestion[];
      const applied = editorRef.current.applyCritiques(suggestions);
      if (applied > 0) {
        showToast(`${applied} sorotan Dosen Penguji ditandai di kertas.`);
      } else {
        showToast("Tidak ada kalimat yang perlu ditandai saat ini.");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memanggil Dosen Penguji."
      );
    } finally {
      setIsCritiqueLoading(false);
    }
  };

  // Blocker handlers
  const handleSubmitBlocker = useCallback(
    (sectionTitle: string, note: string) => {
      if (!user) return;
      const now = Date.now();
      const currentSession = Number(
        ydoc.getMap<unknown>("roomState").get("sessionNumber") || 1
      );
      const blocker: BlockerInfo = {
        id: crypto.randomUUID(),
        userName: user.userName,
        sectionTitle,
        note,
        createdAt: now,
      };

      ydoc.transact(() => {
        ydoc.getMap<unknown>("roomState").set("activeBlocker", blocker);
        ydoc.getMap<unknown>("roomState").set("lastActivityAt", now);
        ydoc.getArray<MutationLogEntry>("mutationLogs").push([
          {
            id: crypto.randomUUID(),
            timestamp: now,
            sessionNumber: currentSession,
            userId: user.userId,
            userName: user.userName,
            sectionTitle,
            activityType: "BLOCKER_ALERT",
            detail: `Menandai hambatan: "${note}"`,
          },
        ]);
      });
    },
    [user, ydoc]
  );

  const handleResolveBlocker = useCallback(() => {
    const now = Date.now();
    ydoc.transact(() => {
      ydoc.getMap<unknown>("roomState").set("activeBlocker", null);
      ydoc.getMap<unknown>("roomState").set("lastActivityAt", now);
    });
  }, [ydoc]);

  // Host session controls
  const handleEndSession = useCallback(() => {
    if (!user?.isHost) return;
    editorRef.current?.flushMutations();
    ydoc.getMap<unknown>("roomState").set("isSessionActive", false);
    setIsReportModalOpen(true);
  }, [user, ydoc]);

  const handleNextSession = useCallback(() => {
    if (!user?.isHost) return;
    const roomStateMap = ydoc.getMap<unknown>("roomState");
    const currentNum = Number(roomStateMap.get("sessionNumber") || 1);
    const now = Date.now();

    ydoc.transact(() => {
      roomStateMap.set("sessionNumber", currentNum + 1);
      roomStateMap.set("isSessionActive", true);
      roomStateMap.set("sessionStartedAt", now);
      roomStateMap.set("lastActivityAt", now);
    });
    setIsReportModalOpen(false);
  }, [user, ydoc]);

  const handleShareWhatsApp = () => {
    const url = window.location.href;
    const text = `Gabung kolaborasi "${roomTitle}" di CoDraft:\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDocumentSnapshot = useCallback((text: string, html: string) => {
    setDocSnapshot({ text, html });
  }, []);

  if (!userChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9] text-xs text-slate-500">
        Memuat ruang kerja...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      {/* Join Modal if active tab has no sessionStorage identity */}
      {!user && (
        <JoinModal
          roomId={roomId}
          roomTitle={roomTitle}
          onJoin={(joinedUser) => setUser(joinedUser)}
        />
      )}

      {/* Thin Floating Top Bar */}
      <header className="no-print fixed left-1/2 top-3 z-30 w-[calc(100%-1.5rem)] max-w-5xl -translate-x-1/2 rounded-full border border-slate-200/90 bg-white/92 px-3.5 py-1.5 shadow-[0_4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          {/* Left: Home icon + Room Title + Session Dot Indicator */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              title="Beranda CoDraft"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-indigo-600"
            >
              <FileText className="h-3.5 w-3.5" />
            </Link>

            <span className="max-w-[140px] truncate text-xs font-bold text-slate-900 sm:max-w-[220px]">
              {roomTitle}
            </span>

            <span
              title={
                isSessionActive
                  ? `Sesi #${sessionNumber} Aktif`
                  : `Sesi #${sessionNumber} Terkunci`
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isSessionActive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <span
                className={`h-2 w-2 ${
                  isSessionActive
                    ? "rounded-full bg-emerald-500"
                    : "rounded-[2px] bg-slate-500"
                }`}
              />
              <span>
                {isSessionActive ? `Sesi #${sessionNumber}` : "Terkunci"}
              </span>
            </span>
          </div>

          {/* Center: Live Presence Avatars */}
          <div className="hidden items-center gap-1.5 sm:flex">
            <div className="flex -space-x-1.5">
              {peers.slice(0, 6).map((peer) => (
                <div
                  key={peer.clientId}
                  title={`${peer.userName}${
                    peer.isTyping ? " (mengetik...)" : ""
                  }`}
                  style={{ backgroundColor: peer.userColor }}
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-sm ${
                    peer.isTyping ? "ring-2 ring-indigo-500 ring-offset-1" : ""
                  }`}
                >
                  {getInitials(peer.userName)}
                  {peer.isTyping && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-400 animate-pulse" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Compact Icon Actions + AI + Host Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              title="Bagikan ke WhatsApp"
              aria-label="Bagikan ke WhatsApp"
              className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-600 transition hover:bg-emerald-50"
            >
              <MessageCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              title={copiedLink ? "Tautan disalin" : "Salin Tautan"}
              aria-label="Salin Tautan"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              disabled={!isSessionActive}
              onClick={() => setIsBlockerModalOpen(true)}
              title="Blocker Alert"
              aria-label="Blocker Alert"
              className="flex h-7 w-7 items-center justify-center rounded-full text-amber-600 transition hover:bg-amber-50 disabled:opacity-40"
            >
              <AlertTriangle className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!isSessionActive || isCritiqueLoading}
              onClick={handleRunDosenPenguji}
              title="Audit kalimat proposal dengan AI Dosen Penguji"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-600 to-indigo-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {isCritiqueLoading ? "Mengaudit..." : "Dosen Penguji"}
              </span>
            </button>

            {user?.isHost && isSessionActive && (
              <button
                type="button"
                onClick={handleEndSession}
                title="Akhiri Sesi & Buka Laporan Mutasi"
                className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Lock className="h-3 w-3" />
                <span className="hidden sm:inline">Selesai &amp; Mutasi</span>
              </button>
            )}

            {user?.isHost && !isSessionActive && (
              <>
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(true)}
                  title="Lihat Laporan Mutasi"
                  aria-label="Lihat Laporan Mutasi"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-indigo-600 transition hover:bg-slate-50"
                >
                  <FileBarChart2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextSession}
                  title="Lanjut Sesi Berikutnya"
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Play className="h-3 w-3" />
                  <span className="hidden sm:inline">Lanjut Sesi</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Subtle Floating Toast */}
      {toastMessage && (
        <div className="no-print fixed right-4 top-16 z-40 flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Desk Workspace with Centered A4 Canvas */}
      <main className="no-print px-3 pb-24 pt-16 sm:px-6 sm:pt-20">
        {/* Thin Conditional Blocker Strip Above Paper */}
        {activeBlocker && (
          <div className="mx-auto mb-3 flex w-full max-w-[794px] items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 shadow-sm">
            <span className="truncate font-medium">
              ⚠️ <strong>{activeBlocker.sectionTitle}</strong> ({activeBlocker.userName}):{" "}
              {activeBlocker.note}
            </span>
            <button
              type="button"
              disabled={!isSessionActive}
              onClick={handleResolveBlocker}
              title="Tandai Teratasi"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Teratasi</span>
            </button>
          </div>
        )}

        {/* Direct View Print A4 Sheet */}
        {user && provider && (
          <TiptapEditor
            ref={editorRef}
            roomId={roomId}
            ydoc={ydoc}
            provider={provider}
            user={user}
            isSessionActive={isSessionActive}
            onSectionChange={setCurrentSection}
            onDocumentSnapshot={handleDocumentSnapshot}
            onLogMutation={appendMutationLog}
            onTypingChange={handleTypingChange}
            onTouchActivity={touchActivity}
          />
        )}
      </main>

      {/* Modals */}
      <BlockerModal
        isOpen={isBlockerModalOpen}
        defaultSection={currentSection}
        onClose={() => setIsBlockerModalOpen(false)}
        onSubmit={handleSubmitBlocker}
      />

      <MutationReportModal
        isOpen={isReportModalOpen}
        roomId={roomId}
        roomTitle={roomTitle}
        sessionNumber={sessionNumber}
        isSessionActive={isSessionActive}
        isHost={Boolean(user?.isHost)}
        sessionStartedAt={sessionStartedAt}
        lastActivityAt={lastActivityAt}
        logs={mutationLogs}
        documentText={docSnapshot.text}
        onClose={() => setIsReportModalOpen(false)}
        onNextSession={handleNextSession}
      />

      {/* Print-Only Output: Clean A4 Proposal + Mutation Ledger Appendix */}
      <PrintDocumentAppendix
        roomId={roomId}
        roomTitle={roomTitle}
        sessionNumber={sessionNumber}
        sessionStartedAt={sessionStartedAt}
        lastActivityAt={lastActivityAt}
        documentHtml={docSnapshot.html}
        documentText={docSnapshot.text}
        logs={mutationLogs}
      />
    </div>
  );
}
