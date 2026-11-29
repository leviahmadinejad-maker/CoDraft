"use client";

import { useState } from "react";
import { FileText, LogIn } from "lucide-react";
import { pickUserColor } from "@/lib/utils";
import type { RoomUser } from "@/lib/types";

interface JoinModalProps {
  roomId: string;
  roomTitle?: string;
  onJoin: (user: RoomUser) => void;
}

export function JoinModal({ roomId, roomTitle, onJoin }: JoinModalProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Masukkan Nama Tampilan.");
      return;
    }

    const userId = crypto.randomUUID();
    const user: RoomUser = {
      userId,
      userName: cleanName,
      userColor: pickUserColor(userId),
      isHost: false,
    };

    try {
      sessionStorage.setItem(`codraft_user_${roomId}`, JSON.stringify(user));
    } catch {
      // Ignore storage errors
    }

    onJoin(user);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">CoDraft</h2>
            {roomTitle && (
              <p className="truncate text-xs text-slate-500">{roomTitle}</p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="joinDisplayName"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nama Tampilan
            </label>
            <input
              id="joinDisplayName"
              type="text"
              autoFocus
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Nadya Putri"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600">{error}</p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <LogIn className="h-4 w-4" />
            <span>Masuk</span>
          </button>
        </form>
      </div>
    </div>
  );
}
