"use client";

import { useEffect, useState } from "react";
import {
  computeIntegrityHash,
  formatDuration,
  formatTimeWIB,
} from "@/lib/utils";
import type { MutationLogEntry } from "@/lib/types";

interface PrintDocumentAppendixProps {
  roomId: string;
  roomTitle: string;
  sessionNumber: number;
  sessionStartedAt: number;
  lastActivityAt: number;
  documentHtml: string;
  documentText: string;
  logs: MutationLogEntry[];
}

export function PrintDocumentAppendix({
  roomId,
  roomTitle,
  sessionNumber,
  sessionStartedAt,
  lastActivityAt,
  documentHtml,
  documentText,
  logs,
}: PrintDocumentAppendixProps) {
  const [integrityHash, setIntegrityHash] = useState("Menghitung...");

  useEffect(() => {
    let cancelled = false;
    computeIntegrityHash({
      roomId,
      roomTitle,
      sessionNumber,
      logs,
      documentText,
    }).then((h) => {
      if (!cancelled) setIntegrityHash(h);
    });
    return () => {
      cancelled = true;
    };
  }, [roomId, roomTitle, sessionNumber, logs, documentText]);

  const sortedLogs = [...logs].sort((a, b) => a.timestamp - b.timestamp);
  const members = Array.from(
    new Set(sortedLogs.map((l) => l.userName).filter(Boolean))
  );
  const aiRevisions = sortedLogs.filter(
    (l) => l.activityType === "REVISI_STANDAR_AI"
  ).length;
  const durationMs =
    sortedLogs.length >= 2
      ? sortedLogs[sortedLogs.length - 1].timestamp - sortedLogs[0].timestamp
      : Math.max(0, lastActivityAt - sessionStartedAt);

  return (
    <div className="print-only bg-white text-slate-900">
      {/* Halaman Utama: Proposal A4 Bersih */}
      <section>
        <div
          className="ProseMirror"
          dangerouslySetInnerHTML={{
            __html:
              documentHtml ||
              "<p><em>Dokumen masih kosong saat pencetakan.</em></p>",
          }}
        />
      </section>

      {/* Lampiran Terakhir: Laporan Mutasi Kerja & SHA-256 */}
      <section className="print-page-break pt-2">
        <div className="mb-4 border-b-2 border-slate-900 pb-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Lampiran Audit Kolaborasi CoDraft
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Laporan Mutasi Kerja &amp; Integritas Sesi
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {roomTitle} • Room: {roomId} • Sesi #{sessionNumber} • Dicetak{" "}
            {formatTimeWIB(Date.now())}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs">
          <div>
            <span className="block text-[10px] font-semibold uppercase text-slate-500">
              Durasi Tercatat
            </span>
            <strong className="text-sm text-slate-900">
              {formatDuration(durationMs)}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] font-semibold uppercase text-slate-500">
              Anggota Terlibat ({members.length})
            </span>
            <strong className="text-xs text-slate-900">
              {members.length > 0 ? members.join(", ") : "-"}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] font-semibold uppercase text-slate-500">
              Revisi Standar AI
            </span>
            <strong className="text-sm text-slate-900">{aiRevisions} Kali</strong>
          </div>
        </div>

        <div className="mb-4 rounded-lg border border-slate-300 bg-slate-50 p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-600">
            Session Integrity Hash (SHA-256)
          </span>
          <p className="mt-1 break-all font-mono text-[10px] font-semibold text-slate-900">
            {integrityHash}
          </p>
        </div>

        <table className="w-full border-collapse border border-slate-300 text-left text-[10px]">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="border border-slate-300 px-2 py-1.5">Waktu WIB</th>
              <th className="border border-slate-300 px-2 py-1.5">Sesi</th>
              <th className="border border-slate-300 px-2 py-1.5">Anggota</th>
              <th className="border border-slate-300 px-2 py-1.5">Bagian</th>
              <th className="border border-slate-300 px-2 py-1.5">Mutasi</th>
              <th className="border border-slate-300 px-2 py-1.5">Detail</th>
            </tr>
          </thead>
          <tbody>
            {sortedLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-slate-300 px-2 py-4 text-center text-slate-500"
                >
                  Tidak ada catatan mutasi kerja.
                </td>
              </tr>
            ) : (
              sortedLogs.map((log) => (
                <tr key={log.id}>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono">
                    {formatTimeWIB(log.timestamp)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    #{log.sessionNumber}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                    {log.userName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {log.sectionTitle}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono">
                    {log.activityType}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {log.detail}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
