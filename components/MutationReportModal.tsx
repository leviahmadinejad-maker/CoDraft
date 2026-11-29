"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  FileCheck2,
  Play,
  Printer,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  ACTIVITY_BADGE_MAP,
  computeIntegrityHash,
  formatDuration,
  formatTimeWIB,
} from "@/lib/utils";
import type { MutationLogEntry } from "@/lib/types";

interface MutationReportModalProps {
  isOpen: boolean;
  roomId: string;
  roomTitle: string;
  sessionNumber: number;
  isSessionActive: boolean;
  isHost: boolean;
  sessionStartedAt: number;
  lastActivityAt: number;
  logs: MutationLogEntry[];
  documentText: string;
  onClose: () => void;
  onNextSession: () => void;
}

export function MutationReportModal({
  isOpen,
  roomId,
  roomTitle,
  sessionNumber,
  isSessionActive,
  isHost,
  sessionStartedAt,
  lastActivityAt,
  logs,
  documentText,
  onClose,
  onNextSession,
}: MutationReportModalProps) {
  const [selectedSession, setSelectedSession] = useState<number | "ALL">("ALL");
  const [integrityHash, setIntegrityHash] = useState<string>("Menghitung...");
  const [copiedHash, setCopiedHash] = useState(false);

  const sessionTabs = useMemo(() => {
    const set = new Set<number>();
    for (let i = 1; i <= sessionNumber; i++) set.add(i);
    logs.forEach((l) => set.add(l.sessionNumber));
    return Array.from(set).sort((a, b) => a - b);
  }, [sessionNumber, logs]);

  const filteredLogs = useMemo(() => {
    const base =
      selectedSession === "ALL"
        ? logs
        : logs.filter((l) => l.sessionNumber === selectedSession);
    return [...base].sort((a, b) => a.timestamp - b.timestamp);
  }, [logs, selectedSession]);

  const summary = useMemo(() => {
    const members = Array.from(
      new Set(filteredLogs.map((l) => l.userName).filter(Boolean))
    );
    const aiRevisions = filteredLogs.filter(
      (l) => l.activityType === "REVISI_STANDAR_AI"
    ).length;

    let durationMs = 0;
    if (filteredLogs.length >= 2) {
      durationMs =
        filteredLogs[filteredLogs.length - 1].timestamp -
        filteredLogs[0].timestamp;
    } else if (selectedSession === sessionNumber || selectedSession === "ALL") {
      durationMs = Math.max(0, lastActivityAt - sessionStartedAt);
    }

    return {
      durationLabel: formatDuration(durationMs),
      members,
      aiRevisions,
    };
  }, [
    filteredLogs,
    selectedSession,
    sessionNumber,
    lastActivityAt,
    sessionStartedAt,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    computeIntegrityHash({
      roomId,
      roomTitle,
      sessionNumber,
      logs,
      documentText,
    }).then((hash) => {
      if (!cancelled) setIntegrityHash(hash);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, roomId, roomTitle, sessionNumber, logs, documentText]);

  if (!isOpen) return null;

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(integrityHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Laporan Mutasi Kerja &amp; Integritas Sesi
              </h2>
              <p className="text-xs text-slate-500">
                {roomTitle} • Sesi #{sessionNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Executive Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Clock className="h-3.5 w-3.5 text-indigo-600" />
                <span>Durasi Tercatat</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900">
                {summary.durationLabel}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {filteredLogs.length} entri mutasi
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                <span>Kontributor</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900">
                {summary.members.length} Orang
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {summary.members.length > 0
                  ? summary.members.join(", ")
                  : "Belum ada aktivitas"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                <span>Revisi Standar AI</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900">
                {summary.aiRevisions} Kali
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Diterapkan dari Dosen Penguji
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>SHA-256 Integrity</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  {copiedHash ? (
                    <>
                      <Check className="h-3 w-3" /> Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Salin
                    </>
                  )}
                </button>
              </div>
              <p
                title={integrityHash}
                className="mt-1.5 truncate font-mono text-xs font-semibold text-slate-900"
              >
                {integrityHash}
              </p>
              <p className="mt-0.5 text-[11px] text-indigo-700/80">
                Hash integritas naskah &amp; mutasi
              </p>
            </div>
          </div>

          {/* Session Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSession("ALL")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedSession === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Semua Sesi
              </button>
              {sessionTabs.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedSession(num)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedSession === num
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Sesi #{num}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3.5 py-2.5">Waktu WIB</th>
                  <th className="px-3.5 py-2.5">Sesi</th>
                  <th className="px-3.5 py-2.5">Anggota</th>
                  <th className="px-3.5 py-2.5">Bagian Dokumen</th>
                  <th className="px-3.5 py-2.5">Jenis Mutasi</th>
                  <th className="px-3.5 py-2.5">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      Belum ada catatan mutasi pada sesi ini.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((entry) => {
                    const badge = ACTIVITY_BADGE_MAP[entry.activityType] || {
                      label: entry.activityType,
                      className: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    return (
                      <tr
                        key={entry.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                          {formatTimeWIB(entry.timestamp)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-700">
                          #{entry.sessionNumber}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-900">
                          {entry.userName}
                        </td>
                        <td className="max-w-[180px] truncate px-3.5 py-2.5 text-slate-700">
                          {entry.sectionTitle || "Dokumen"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {entry.detail}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100"
          >
            <Printer className="h-4 w-4 text-indigo-600" />
            <span>Cetak / Simpan PDF</span>
          </button>

          {isHost && !isSessionActive && (
            <button
              type="button"
              onClick={onNextSession}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Play className="h-4 w-4" />
              <span>Lanjutkan ke Sesi Berikutnya</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
