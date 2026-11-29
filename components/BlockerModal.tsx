"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

interface BlockerModalProps {
  isOpen: boolean;
  defaultSection: string;
  onClose: () => void;
  onSubmit: (sectionTitle: string, note: string) => void;
}

export function BlockerModal({
  isOpen,
  defaultSection,
  onClose,
  onSubmit,
}: BlockerModalProps) {
  const [sectionTitle, setSectionTitle] = useState(defaultSection);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (isOpen) {
      setSectionTitle(defaultSection || "Bagian Dokumen");
      setNote("");
    }
  }, [isOpen, defaultSection]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTitle.trim() || !note.trim()) return;
    onSubmit(sectionTitle.trim(), note.trim());
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Blocker Alert</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            maxLength={80}
            value={sectionTitle}
            onChange={(e) => setSectionTitle(e.target.value)}
            placeholder="Bagian dokumen..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />

          <textarea
            required
            autoFocus
            rows={3}
            maxLength={220}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan hambatan untuk tim..."
            className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
            >
              Tampilkan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
