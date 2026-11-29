"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCursor from "@tiptap/extension-collaboration-cursor";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Bold,
  Heading1,
  Heading2,
  Italic,
  List,
  Plus,
  Table as TableIcon,
  Trash2,
} from "lucide-react";
import type * as Y from "yjs";
import type { LocalCollabProvider } from "@/lib/realtime";
import { CritiqueHighlight } from "@/lib/critiqueMark";
import { buildInitialProposalHtml } from "@/lib/proposalTemplate";
import type {
  ActiveCritiquePopover,
  CritiqueIssueType,
  CritiqueSuggestion,
  MutationActivityType,
  RoomUser,
  TemplateId,
} from "@/lib/types";
import { CritiquePopover } from "./CritiquePopover";

const A4_PAGE_HEIGHT_PX = 1122.5;
const MUTATION_DEBOUNCE_MS = 6000;

export interface TiptapEditorHandle {
  applyCritiques: (suggestions: CritiqueSuggestion[]) => number;
  flushMutations: () => void;
  getText: () => string;
  getHtml: () => string;
}

interface TiptapEditorProps {
  roomId: string;
  ydoc: Y.Doc;
  provider: LocalCollabProvider;
  user: RoomUser;
  isSessionActive: boolean;
  onSectionChange: (sectionTitle: string) => void;
  onDocumentSnapshot: (text: string, html: string) => void;
  onLogMutation: (entry: {
    activityType: MutationActivityType;
    sectionTitle: string;
    detail: string;
  }) => void;
  onTypingChange: (isTyping: boolean) => void;
  onTouchActivity: () => void;
}

function getCurrentSectionTitle(editor: Editor): string {
  try {
    const { from } = editor.state.selection;
    let lastHeading = "Pembuka Dokumen";
    editor.state.doc.descendants((node, pos) => {
      if (pos > from) return false;
      if (node.type.name === "heading" && node.textContent.trim()) {
        lastHeading = node.textContent.trim().slice(0, 60);
      }
      return true;
    });
    return lastHeading;
  } catch {
    return "Pembuka Dokumen";
  }
}

function findQuoteRangeInDoc(
  doc: ProseMirrorNode,
  quote: string
): { from: number; to: number } | null {
  const cleanQuote = quote.trim();
  if (!cleanQuote) return null;

  const chars: Array<{ ch: string; pos: number }> = [];
  doc.descendants((node, pos) => {
    if (node.isText && node.text) {
      for (let i = 0; i < node.text.length; i++) {
        chars.push({ ch: node.text[i], pos: pos + i });
      }
      return false;
    }
    if (node.isTextblock && chars.length > 0) {
      if (chars[chars.length - 1].ch !== "\n") {
        chars.push({ ch: "\n", pos: -1 });
      }
    }
    return true;
  });

  const flatText = chars.map((c) => c.ch).join("");

  let startIndex = flatText.indexOf(cleanQuote);
  let matchLen = cleanQuote.length;

  if (startIndex === -1) {
    const lowerFlat = flatText.toLowerCase();
    const lowerQuote = cleanQuote.toLowerCase();
    startIndex = lowerFlat.indexOf(lowerQuote);
  }

  if (startIndex === -1) {
    // Fallback: match first 6 significant words if exact quote had minor diffs
    const words = cleanQuote.split(/\s+/).filter(Boolean);
    if (words.length >= 4) {
      const partial = words.slice(0, Math.min(6, words.length)).join(" ");
      const partialIdx = flatText.toLowerCase().indexOf(partial.toLowerCase());
      if (partialIdx !== -1) {
        startIndex = partialIdx;
        matchLen = partial.length;
      }
    }
  }

  if (startIndex === -1) return null;

  const slice = chars.slice(startIndex, startIndex + matchLen);
  const validPositions = slice.filter((item) => item.pos >= 0);
  if (validPositions.length === 0) return null;

  const from = validPositions[0].pos;
  const to = validPositions[validPositions.length - 1].pos + 1;
  return { from, to };
}

function findCritiqueRangeById(
  doc: ProseMirrorNode,
  critiqueId: string
): { from: number; to: number; text: string } | null {
  let from = -1;
  let to = -1;
  let text = "";

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return true;
    const match = node.marks.find(
      (m) =>
        m.type.name === "critiqueHighlight" &&
        m.attrs.critiqueId === critiqueId
    );
    if (match) {
      if (from === -1) {
        from = pos;
      }
      to = pos + node.text.length;
      text += node.text;
    }
    return true;
  });

  if (from === -1 || to === -1) return null;
  return { from, to, text };
}

export const TiptapEditor = forwardRef<TiptapEditorHandle, TiptapEditorProps>(
  function TiptapEditor(
    {
      roomId,
      ydoc,
      provider,
      user,
      isSessionActive,
      onSectionChange,
      onDocumentSnapshot,
      onLogMutation,
      onTypingChange,
      onTouchActivity,
    },
    ref
  ) {
    const paperRef = useRef<HTMLDivElement | null>(null);
    const [paperHeight, setPaperHeight] = useState<number>(A4_PAGE_HEIGHT_PX);
    const [activePopover, setActivePopover] =
      useState<ActiveCritiquePopover | null>(null);
    const [isInTable, setIsInTable] = useState(false);

    const prevLenRef = useRef<number>(0);
    const pendingRef = useRef<{
      addedChars: number;
      removedChars: number;
      pastedChars: number;
      sectionTitle: string;
    }>({
      addedChars: 0,
      removedChars: 0,
      pastedChars: 0,
      sectionTitle: "Pembuka Dokumen",
    });
    const pasteFlagRef = useRef<{ chars: number; expiresAt: number } | null>(
      null
    );
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const templateInitDoneRef = useRef(false);

    const onLogMutationRef = useRef(onLogMutation);
    onLogMutationRef.current = onLogMutation;
    const onSectionChangeRef = useRef(onSectionChange);
    onSectionChangeRef.current = onSectionChange;
    const onDocumentSnapshotRef = useRef(onDocumentSnapshot);
    onDocumentSnapshotRef.current = onDocumentSnapshot;
    const onTypingChangeRef = useRef(onTypingChange);
    onTypingChangeRef.current = onTypingChange;
    const onTouchActivityRef = useRef(onTouchActivity);
    onTouchActivityRef.current = onTouchActivity;

    const flushMutationBuffer = useCallback(() => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const buf = pendingRef.current;
      if (
        buf.addedChars === 0 &&
        buf.removedChars === 0 &&
        buf.pastedChars === 0
      ) {
        return;
      }

      const section = buf.sectionTitle || "Pembuka Dokumen";

      if (buf.pastedChars > 0) {
        const approxWords = Math.max(1, Math.round(buf.pastedChars / 6));
        onLogMutationRef.current({
          activityType: "TEMPEL_TEKS",
          sectionTitle: section,
          detail: `Menempel ${buf.pastedChars} karakter (~${approxWords} kata)`,
        });
      } else if (
        buf.removedChars > buf.addedChars ||
        (buf.removedChars >= 8 && buf.addedChars > 0)
      ) {
        onLogMutationRef.current({
          activityType: "REVISI_TEKS",
          sectionTitle: section,
          detail: `Merevisi konten (+${buf.addedChars} / -${buf.removedChars} karakter)`,
        });
      } else if (buf.addedChars > 0) {
        const approxWords = Math.max(1, Math.round(buf.addedChars / 6));
        onLogMutationRef.current({
          activityType: "PENGETIKAN_LANGSUNG",
          sectionTitle: section,
          detail: `Mengetik ${buf.addedChars} karakter (~${approxWords} kata)`,
        });
      } else if (buf.removedChars > 0) {
        onLogMutationRef.current({
          activityType: "REVISI_TEKS",
          sectionTitle: section,
          detail: `Menghapus ${buf.removedChars} karakter`,
        });
      }

      pendingRef.current = {
        addedChars: 0,
        removedChars: 0,
        pastedChars: 0,
        sectionTitle: section,
      };
    }, []);

    useEffect(() => {
      return () => {
        flushMutationBuffer();
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      };
    }, [flushMutationBuffer]);

    const editor = useEditor({
      immediatelyRender: false,
      editable: isSessionActive,
      extensions: [
        StarterKit.configure({
          history: false,
        }),
        Collaboration.configure({
          fragment: ydoc.getXmlFragment("default"),
        }),
        CollaborationCursor.configure({
          provider,
          user: {
            name: user.userName,
            color: user.userColor,
          },
        }),
        Table.configure({
          resizable: false,
        }),
        TableRow,
        TableHeader,
        TableCell,
        CritiqueHighlight,
        Placeholder.configure({
          placeholder: "Mulai mengetik di atas lembar A4...",
        }),
      ],
      editorProps: {
        attributes: {
          class: "focus:outline-none min-h-[247mm] text-[11pt] leading-[1.65]",
        },
        handlePaste: (_view, event) => {
          const pastedText = event.clipboardData?.getData("text/plain") || "";
          if (pastedText.trim().length > 0) {
            pasteFlagRef.current = {
              chars: pastedText.trim().length,
              expiresAt: Date.now() + 1000,
            };
          }
          return false;
        },
      },
      onCreate: ({ editor: ed }) => {
        prevLenRef.current = ed.state.doc.textContent.length;
        onDocumentSnapshotRef.current(ed.getText(), ed.getHTML());
        onSectionChangeRef.current(getCurrentSectionTitle(ed));
        setIsInTable(ed.isActive("table"));
      },
      onSelectionUpdate: ({ editor: ed }) => {
        onSectionChangeRef.current(getCurrentSectionTitle(ed));
        setIsInTable(ed.isActive("table"));
      },
      onTransaction: ({ editor: ed, transaction }) => {
        const currentLen = ed.state.doc.textContent.length;
        setIsInTable(ed.isActive("table"));

        if (transaction.docChanged) {
          const delta = currentLen - prevLenRef.current;
          prevLenRef.current = currentLen;
          onDocumentSnapshotRef.current(ed.getText(), ed.getHTML());

          const isRemoteOrSystem =
            Boolean(transaction.getMeta("y-sync$")) ||
            Boolean(transaction.getMeta("codraft-ai-op"));

          if (!isRemoteOrSystem) {
            const sectionTitle = getCurrentSectionTitle(ed);
            onSectionChangeRef.current(sectionTitle);
            onTouchActivityRef.current();

            onTypingChangeRef.current(true);
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            typingTimerRef.current = setTimeout(() => {
              onTypingChangeRef.current(false);
            }, 2200);

            const activePaste = pasteFlagRef.current;
            if (activePaste && Date.now() <= activePaste.expiresAt) {
              pendingRef.current.pastedChars += Math.max(
                activePaste.chars,
                Math.max(0, delta)
              );
              pasteFlagRef.current = null;
            } else if (delta > 0) {
              pendingRef.current.addedChars += delta;
            } else if (delta < 0) {
              pendingRef.current.removedChars += Math.abs(delta);
            }

            pendingRef.current.sectionTitle = sectionTitle;

            if (debounceTimerRef.current) {
              clearTimeout(debounceTimerRef.current);
            }
            debounceTimerRef.current = setTimeout(() => {
              flushMutationBuffer();
            }, MUTATION_DEBOUNCE_MS);
          }
        }
      },
    });

    // Initialize template content once when Y.XmlFragment is empty
    useEffect(() => {
      if (!editor || templateInitDoneRef.current) return;
      let cancelled = false;

      const initOnce = async () => {
        await provider.whenReady;
        // Brief window to allow BroadcastChannel peers to send existing state
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (cancelled || templateInitDoneRef.current) return;

        const fragment = ydoc.getXmlFragment("default");
        const roomStateMap = ydoc.getMap<unknown>("roomState");

        if (fragment.length === 0 && !roomStateMap.get("initialized")) {
          let roomTitle = "Proposal Proyek";
          let templateId: TemplateId = "standard";

          try {
            const rawInit = localStorage.getItem(`codraft_init_${roomId}`);
            if (rawInit) {
              const parsed = JSON.parse(rawInit) as {
                roomTitle?: string;
                templateId?: TemplateId;
              };
              if (parsed.roomTitle?.trim()) roomTitle = parsed.roomTitle.trim();
              if (parsed.templateId === "blank" || parsed.templateId === "standard") {
                templateId = parsed.templateId;
              }
            }
          } catch {
            // Ignore storage read errors
          }

          const html = buildInitialProposalHtml(roomTitle, templateId);
          ydoc.transact(() => {
            roomStateMap.set("initialized", true);
            if (!roomStateMap.has("roomTitle")) {
              roomStateMap.set("roomTitle", roomTitle);
            }
          });
          editor.commands.setContent(html, false);
          prevLenRef.current = editor.state.doc.textContent.length;
          onDocumentSnapshotRef.current(editor.getText(), editor.getHTML());
        }

        templateInitDoneRef.current = true;
      };

      void initOnce();
      return () => {
        cancelled = true;
      };
    }, [editor, provider, roomId, ydoc]);

    // Sync editable state
    useEffect(() => {
      if (editor) {
        editor.setEditable(isSessionActive);
      }
    }, [editor, isSessionActive]);

    // Sync user awareness metadata
    useEffect(() => {
      if (editor) {
        editor.commands.updateUser({
          name: user.userName,
          color: user.userColor,
        });
      }
    }, [editor, user.userName, user.userColor]);

    // Measure A4 sheet height for visual page break indicators
    useEffect(() => {
      const el = paperRef.current;
      if (!el || typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setPaperHeight(entry.contentRect.height);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    // Imperative handle for parent RoomWorkspace
    useImperativeHandle(
      ref,
      () => ({
        applyCritiques: (suggestions: CritiqueSuggestion[]) => {
          if (!editor) return 0;
          const markType = editor.schema.marks.critiqueHighlight;
          if (!markType) return 0;

          const { state, view } = editor;
          const tr = state.tr.setMeta("codraft-ai-op", true);
          let appliedCount = 0;

          for (const item of suggestions) {
            const range = findQuoteRangeInDoc(state.doc, item.exactQuote);
            if (!range || range.from >= range.to) continue;

            const critiqueId = crypto.randomUUID();
            const mark = markType.create({
              critiqueId,
              issueType: item.issueType,
              reason: item.reason,
              suggestedRewrite: item.suggestedRewrite,
            });
            tr.addMark(range.from, range.to, mark);
            appliedCount++;
          }

          if (appliedCount > 0) {
            view.dispatch(tr);
            onDocumentSnapshotRef.current(editor.getText(), editor.getHTML());
          }
          return appliedCount;
        },
        flushMutations: flushMutationBuffer,
        getText: () => editor?.getText() || "",
        getHtml: () => editor?.getHTML() || "",
      }),
      [editor, flushMutationBuffer]
    );

    // Handle click on inline highlight mark
    const handlePaperClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const markEl = target?.closest("mark[data-critique-id]") as HTMLElement | null;
      if (!markEl) return;

      const critiqueId = markEl.getAttribute("data-critique-id");
      if (!critiqueId) return;

      const issueType = (markEl.getAttribute("data-issue-type") ||
        "KURANG_DATA") as CritiqueIssueType;
      const reason = markEl.getAttribute("data-reason") || "";
      const suggestedRewrite =
        markEl.getAttribute("data-suggested-rewrite") || "";
      const originalText = markEl.textContent || "";
      const rect = markEl.getBoundingClientRect();

      setActivePopover({
        critiqueId,
        issueType,
        reason,
        suggestedRewrite,
        originalText,
        rect: {
          top: rect.top,
          left: rect.left,
          bottom: rect.bottom,
        },
      });
    };

    const handleApplyRewrite = (popover: ActiveCritiquePopover) => {
      if (!editor || !isSessionActive) return;
      const found = findCritiqueRangeById(
        editor.state.doc,
        popover.critiqueId
      );
      if (!found) {
        setActivePopover(null);
        return;
      }

      const markType = editor.schema.marks.critiqueHighlight;
      const tr = editor.state.tr.setMeta("codraft-ai-op", true);
      if (markType) {
        tr.removeMark(found.from, found.to, markType);
      }
      tr.insertText(popover.suggestedRewrite, found.from, found.to);
      editor.view.dispatch(tr);

      prevLenRef.current = editor.state.doc.textContent.length;
      onDocumentSnapshotRef.current(editor.getText(), editor.getHTML());

      onLogMutationRef.current({
        activityType: "REVISI_STANDAR_AI",
        sectionTitle: getCurrentSectionTitle(editor),
        detail: `Menerapkan saran [${popover.issueType}] dari Dosen Penguji`,
      });
      setActivePopover(null);
    };

    const handleDismissCritique = (critiqueId: string) => {
      if (!editor || !isSessionActive) return;
      const found = findCritiqueRangeById(editor.state.doc, critiqueId);
      if (found) {
        const markType = editor.schema.marks.critiqueHighlight;
        const tr = editor.state.tr.setMeta("codraft-ai-op", true);
        if (markType) {
          tr.removeMark(found.from, found.to, markType);
        }
        editor.view.dispatch(tr);
      }
      setActivePopover(null);
    };

    // Page break lines every 297mm
    const pageBreaks: number[] = [];
    for (
      let y = A4_PAGE_HEIGHT_PX;
      y < paperHeight - 36;
      y += A4_PAGE_HEIGHT_PX
    ) {
      pageBreaks.push(Math.round(y));
    }

    return (
      <>
        {/* Centered A4 Paper Sheet */}
        <div
          ref={paperRef}
          onClick={handlePaperClick}
          className="print-doc-canvas relative mx-auto w-full max-w-[794px] min-h-[297mm] border border-slate-200/80 bg-white px-6 py-8 shadow-[0_6px_30px_rgba(15,23,42,0.08)] sm:p-[25mm]"
        >
          {/* Visual Page Break Indicators (hidden in print) */}
          {pageBreaks.map((y, index) => (
            <div
              key={y}
              style={{ top: `${y}px` }}
              aria-hidden="true"
              className="no-print pointer-events-none absolute left-0 right-0 z-10 flex select-none items-center"
            >
              <div className="w-full border-t border-dashed border-slate-300/90" />
              <span className="absolute right-3 -translate-y-1/2 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                Halaman {index + 2}
              </span>
            </div>
          ))}

          <EditorContent editor={editor} />
        </div>

        {/* Inline Critique Popover */}
        <CritiquePopover
          popover={activePopover}
          disabled={!isSessionActive}
          onApply={handleApplyRewrite}
          onDismiss={handleDismissCritique}
          onClose={() => setActivePopover(null)}
        />

        {/* Floating Bottom Format Pill */}
        {isSessionActive && (
          <div className="no-print fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.12)] backdrop-blur-md">
            <FormatBtn
              tooltip="Heading 1"
              active={editor?.isActive("heading", { level: 1 }) ?? false}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              <Heading1 className="h-4 w-4" />
            </FormatBtn>
            <FormatBtn
              tooltip="Heading 2"
              active={editor?.isActive("heading", { level: 2 }) ?? false}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              <Heading2 className="h-4 w-4" />
            </FormatBtn>

            <div className="mx-0.5 h-4 w-px bg-slate-200" />

            <FormatBtn
              tooltip="Tebal (Bold)"
              active={editor?.isActive("bold") ?? false}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <Bold className="h-4 w-4" />
            </FormatBtn>
            <FormatBtn
              tooltip="Miring (Italic)"
              active={editor?.isActive("italic") ?? false}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-4 w-4" />
            </FormatBtn>

            <div className="mx-0.5 h-4 w-px bg-slate-200" />

            <FormatBtn
              tooltip="Daftar Poin"
              active={editor?.isActive("bulletList") ?? false}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <List className="h-4 w-4" />
            </FormatBtn>
            <FormatBtn
              tooltip="Sisipkan Tabel (3x3)"
              active={isInTable}
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run()
              }
            >
              <TableIcon className="h-4 w-4" />
            </FormatBtn>

            {isInTable && (
              <>
                <div className="mx-0.5 h-4 w-px bg-slate-200" />
                <FormatBtn
                  tooltip="Tambah Baris"
                  active={false}
                  onClick={() => editor?.chain().focus().addRowAfter().run()}
                >
                  <Plus className="h-3.5 w-3.5" />
                </FormatBtn>
                <FormatBtn
                  tooltip="Hapus Tabel"
                  active={false}
                  onClick={() => editor?.chain().focus().deleteTable().run()}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </FormatBtn>
              </>
            )}
          </div>
        )}
      </>
    );
  }
);

function FormatBtn({
  tooltip,
  active,
  onClick,
  children,
}: {
  tooltip: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={tooltip}
      aria-label={tooltip}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
        active
          ? "bg-indigo-600 text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}
