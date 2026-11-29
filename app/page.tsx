"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileCheck2, FilePlus2, FileText } from "lucide-react";
import { pickUserColor } from "@/lib/utils";
import type { RoomUser, TemplateId } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [roomTitle, setRoomTitle] = useState("");
  const [templateId, setTemplateId] = useState<TemplateId>("standard");
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = userName.trim();
    const cleanTitle = roomTitle.trim();

    if (!cleanName || !cleanTitle) {
      setError("Isi Nama Tampilan dan Judul Proposal.");
      return;
    }

    setError("");
    setIsCreating(true);

    const roomId = crypto.randomUUID();
    const hostToken = crypto.randomUUID();
    const userId = crypto.randomUUID();
    const userColor = pickUserColor(userId);

    const hostUser: RoomUser = {
      userId,
      userName: cleanName,
      userColor,
      isHost: true,
      hostToken,
    };

    try {
      localStorage.setItem(`codraft_host_${roomId}`, JSON.stringify(hostUser));
      localStorage.setItem(
        `codraft_init_${roomId}`,
        JSON.stringify({ roomTitle: cleanTitle, templateId })
      );
      sessionStorage.setItem(`codraft_user_${roomId}`, JSON.stringify(hostUser));
    } catch {
      // Ignore storage quota issues
    }

    router.push(`/room/${roomId}`);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-4 py-8">
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        {/* Minimal Logo & Open Source Badge */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Co<span className="text-indigo-600">Draft</span>
            </span>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            Open Source • MIT
          </span>
        </div>

        {/* Instant Entry Form */}
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div>
            <label
              htmlFor="userName"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nama Tampilan
            </label>
            <input
              id="userName"
              type="text"
              required
              autoFocus
              maxLength={40}
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Contoh: Raka Pratama"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="roomTitle"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Judul Proposal / Proyek
            </label>
            <input
              id="roomTitle"
              type="text"
              required
              maxLength={140}
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              placeholder="Contoh: Sistem Deteksi Dini Banjir Berbasis IoT"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Templat Kertas A4
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTemplateId("standard")}
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                  templateId === "standard"
                    ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-1 ring-indigo-600/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FileCheck2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    templateId === "standard"
                      ? "text-indigo-600"
                      : "text-slate-400"
                  }`}
                />
                <span className="text-xs font-semibold leading-snug">
                  Proposal Proyek (Standar Kompetisi)
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTemplateId("blank")}
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                  templateId === "blank"
                    ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-1 ring-indigo-600/20"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FilePlus2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    templateId === "blank"
                      ? "text-indigo-600"
                      : "text-slate-400"
                  }`}
                />
                <span className="text-xs font-semibold leading-snug">
                  Lembar Kosong A4
                </span>
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isCreating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{isCreating ? "Membuka..." : "Mulai"}</span>
            {!isCreating && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </main>
  );
}
