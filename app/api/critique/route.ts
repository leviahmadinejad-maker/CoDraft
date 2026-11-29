import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { CritiqueIssueType, CritiqueSuggestion } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const GEMINI_TIMEOUT_MS = 22000;

interface CritiqueRequestBody {
  roomTitle?: string;
  documentText?: string;
}

const VALID_ISSUE_TYPES: CritiqueIssueType[] = [
  "KURANG_DATA",
  "LOGIKA_LEMAH",
  "GAYA_TIDAK_BAKU",
  "BERTELE_TELE",
];

function normalizeIssueType(raw: unknown): CritiqueIssueType {
  const upper = String(raw ?? "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, "_");
  if (VALID_ISSUE_TYPES.includes(upper as CritiqueIssueType)) {
    return upper as CritiqueIssueType;
  }
  if (upper.includes("DATA") || upper.includes("BUKTI")) return "KURANG_DATA";
  if (upper.includes("BAKU") || upper.includes("GAYA")) return "GAYA_TIDAK_BAKU";
  if (upper.includes("TELE") || upper.includes("PANJANG")) return "BERTELE_TELE";
  return "LOGIKA_LEMAH";
}

function clampReasonWords(reason: string): string {
  const words = reason.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 12) return words.join(" ");
  return `${words.slice(0, 12).join(" ")}...`;
}

function makeFormalRewrite(sentence: string, roomTitle: string): string {
  const cleaned = sentence
    .trim()
    .replace(/\b(sangat|banget)\b/gi, "secara signifikan")
    .replace(/\b(yang mana|dimana)\b/gi, "yang")
    .replace(/\bagar supaya\b/gi, "agar")
    .replace(/\bbikin\b/gi, "menghasilkan")
    .replace(/\bpakai\b/gi, "menggunakan")
    .replace(/\s+/g, " ");

  if (!/\d/.test(cleaned)) {
    const base = cleaned.replace(/[.!?]+$/, "");
    return `${base}, yang ditargetkan mampu meningkatkan efisiensi proses hingga 30% dalam implementasi ${roomTitle}.`;
  }
  return cleaned.endsWith(".") ? cleaned : `${cleaned}.`;
}

function buildSmartLocalCritiques(
  roomTitle: string,
  documentText: string
): CritiqueSuggestion[] {
  const results: CritiqueSuggestion[] = [];
  const seenQuotes = new Set<string>();
  const topic = roomTitle.trim() || "proyek ini";

  const addSuggestion = (item: CritiqueSuggestion) => {
    if (results.length >= 4) return;
    if (!item.exactQuote || !documentText.includes(item.exactQuote)) return;
    if (seenQuotes.has(item.exactQuote)) return;
    seenQuotes.add(item.exactQuote);
    results.push({
      ...item,
      reason: clampReasonWords(item.reason),
    });
  };

  // 1. Detect unfilled template placeholders [...]
  const placeholderRegex = /\[[^\]\n]{12,180}\]/g;
  const placeholders = documentText.match(placeholderRegex) || [];

  for (const ph of placeholders) {
    if (results.length >= 2) break;
    const lower = ph.toLowerCase();

    if (lower.includes("konteks masalah") || lower.includes("hambatan")) {
      addSuggestion({
        exactQuote: ph,
        issueType: "KURANG_DATA",
        reason: "Bagian latar belakang masih berupa templat tanpa data masalah.",
        suggestedRewrite: `Dalam implementasi ${topic}, pengguna menghadapi tiga hambatan utama: proses pencatatan manual memakan waktu 45% lebih lama, tingginya tingkat kesalahan input sebesar 18%, serta keterlambatan validasi antar-tim.`,
      });
    } else if (lower.includes("teori") || lower.includes("empiris")) {
      addSuggestion({
        exactQuote: ph,
        issueType: "KURANG_DATA",
        reason: "Klaim empiris memerlukan rujukan survei dan parameter terukur.",
        suggestedRewrite: `Berdasarkan observasi lapangan terhadap 35 responden dan studi literatur terkini, pendekatan terintegrasi terbukti menurunkan waktu pemrosesan data rata-rata dari 12 menit menjadi di bawah 3 menit.`,
      });
    } else if (lower.includes("solusi") || lower.includes("keunggulan")) {
      addSuggestion({
        exactQuote: ph,
        issueType: "LOGIKA_LEMAH",
        reason: "Nilai pembeda dan dampak terukur solusi belum dijabarkan.",
        suggestedRewrite: `${topic} menawarkan arsitektur otomatis real-time yang memangkas waktu koordinasi hingga 40% dibandingkan alur konvensional tanpa memerlukan infrastruktur tambahan.`,
      });
    } else if (lower.includes("alur") || lower.includes("sistem")) {
      addSuggestion({
        exactQuote: ph,
        issueType: "LOGIKA_LEMAH",
        reason: "Mekanisme arsitektur data dan penanganan gagal belum spesifik.",
        suggestedRewrite: `Sistem menerima masukan pengguna melalui antarmuka web, menyinkronkan status secara deterministik lewat CRDT, menyimpan salinan lokal di IndexedDB, serta menerapkan mekanisme fallback otomatis saat koneksi terputus.`,
      });
    } else if (lower.includes("hipotesis") || lower.includes("validasi")) {
      addSuggestion({
        exactQuote: ph,
        issueType: "KURANG_DATA",
        reason: "Metrik keberhasilan dan metode pengujian masih belum diisi.",
        suggestedRewrite: `Pengujian dilakukan menggunakan metode black-box dan System Usability Scale (SUS) pada 20 partisipan dengan target skor kelayakan minimal 80 dan latensi sinkronisasi di bawah 100 ms.`,
      });
    } else {
      addSuggestion({
        exactQuote: ph,
        issueType: "KURANG_DATA",
        reason: "Placeholder templat masih kosong dan perlu diisi fakta spesifik.",
        suggestedRewrite: `Pelaksanaan ${topic} dirancang secara terukur dengan indikator kinerja utama yang diverifikasi melalui uji coba fungsional dan evaluasi pengguna akhir.`,
      });
    }
  }

  // 2. Scan real prose lines/sentences (excluding headings & bracket placeholders)
  const rawLines = documentText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 28 && !/^\[.*\]$/.test(line));

  const candidateSentences: string[] = [];
  for (const line of rawLines) {
    // Skip short table headers or section markers
    if (/^(BAGIAN\s+[IVX]+|[A-D]\.\s+)/i.test(line) && line.length < 75) {
      continue;
    }
    const parts = line
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24 && s.length <= 220 && !/^\[.*\]$/.test(s));
    candidateSentences.push(...parts);
  }

  // Priority A: informal or wordy sentences
  for (const sentence of candidateSentences) {
    if (results.length >= 4) break;
    const isInformal =
      /\b(sangat|banget|bikin|pakai|yang mana|dimana|agar supaya|gitu|kayak)\b/i.test(
        sentence
      );
    const wordCount = sentence.split(/\s+/).length;
    if (isInformal || wordCount > 24) {
      addSuggestion({
        exactQuote: sentence,
        issueType: isInformal ? "GAYA_TIDAK_BAKU" : "BERTELE_TELE",
        reason: isInformal
          ? "Diksi kurang baku untuk standar proposal resmi."
          : "Kalimat terlalu panjang sehingga pesan inti kurang ringkas.",
        suggestedRewrite: makeFormalRewrite(sentence, topic),
      });
    }
  }

  // Priority B: claims without quantitative data
  for (const sentence of candidateSentences) {
    if (results.length >= 4) break;
    const hasMetrics = /\d+%|\d+\s*(menit|detik|jam|hari|orang|responden|ms|kg|rp)/i.test(
      sentence
    );
    if (!hasMetrics) {
      addSuggestion({
        exactQuote: sentence,
        issueType: "KURANG_DATA",
        reason: "Pernyataan belum didukung angka, metrik, atau bukti empiris.",
        suggestedRewrite: makeFormalRewrite(sentence, topic),
      });
    }
  }

  // Priority C: ensure at least 3 highlights if document has text
  for (const sentence of candidateSentences) {
    if (results.length >= 3) break;
    addSuggestion({
      exactQuote: sentence,
      issueType: "GAYA_TIDAK_BAKU",
      reason: "Struktur kalimat dapat dipertajam agar lebih persuasif.",
      suggestedRewrite: makeFormalRewrite(sentence, topic),
    });
  }

  return results;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Waktu tunggu Gemini API habis."));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function POST(req: NextRequest) {
  let body: CritiqueRequestBody;
  try {
    body = (await req.json()) as CritiqueRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Format JSON tidak valid." },
      { status: 400 }
    );
  }

  const roomTitle = (body.roomTitle || "Proposal Proyek").trim();
  const documentText = (body.documentText || "").trim();

  if (documentText.length < 15) {
    return NextResponse.json(
      { error: "Isi dokumen terlalu singkat untuk diaudit." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json({
      critiques: buildSmartLocalCritiques(roomTitle, documentText),
      source: "local-fallback",
    });
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: `Anda adalah Dosen Penguji Proposal Kompetisi yang kritis dan teliti.
Tugas Anda mengaudit naskah proposal dan mengembalikan 3 sampai 5 kritik paling relevan dalam format JSON array murni (tanpa markdown fence).
Setiap objek wajib memiliki skema persis:
{
  "exactQuote": "Kutipan persis karakter-demi-karakter dari teks dokumen (1 kalimat atau 1 placeholder)",
  "issueType": "KURANG_DATA | LOGIKA_LEMAH | GAYA_TIDAK_BAKU | BERTELE_TELE",
  "reason": "Alasan singkat maksimal 12 kata",
  "suggestedRewrite": "Penulisan ulang baku, padat, dan siap tempel sesuai standar proposal"
}
PENTING: exactQuote HARUS persis sama (substring eksak) dengan teks di dalam dokumen agar dapat di-highlight otomatis.`,
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    });

    const prompt = `Judul Proposal: "${roomTitle}"

Teks Dokumen:
"""
${documentText.slice(0, 14000)}
"""

Kembalikan 3 sampai 5 objek JSON kritik.`;

    const result = await withTimeout(
      model.generateContent(prompt),
      GEMINI_TIMEOUT_MS
    );
    const rawText = result.response
      .text()
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) {
      throw new Error("Respons AI bukan array JSON.");
    }

    const validItems: CritiqueSuggestion[] = [];
    for (const item of parsed.slice(0, 5)) {
      const quote =
        typeof item?.exactQuote === "string" ? item.exactQuote.trim() : "";
      const rewrite =
        typeof item?.suggestedRewrite === "string"
          ? item.suggestedRewrite.trim()
          : "";
      const reason =
        typeof item?.reason === "string" ? item.reason.trim() : "";

      if (quote && rewrite && documentText.includes(quote)) {
        validItems.push({
          exactQuote: quote,
          issueType: normalizeIssueType(item?.issueType),
          reason: clampReasonWords(
            reason || "Perlu penajaman data dan struktur kalimat baku."
          ),
          suggestedRewrite: rewrite,
        });
      }
    }

    if (validItems.length === 0) {
      return NextResponse.json({
        critiques: buildSmartLocalCritiques(roomTitle, documentText),
        source: "local-fallback",
      });
    }

    return NextResponse.json({
      critiques: validItems,
      source: "gemini",
    });
  } catch (error) {
    console.error("[/api/critique] Fallback triggered:", error);
    return NextResponse.json({
      critiques: buildSmartLocalCritiques(roomTitle, documentText),
      source: "local-fallback",
    });
  }
}
