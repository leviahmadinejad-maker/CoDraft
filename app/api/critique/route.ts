import { NextResponse } from "next/server";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import type { CritiqueSuggestion } from "@/lib/types";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Skema output JSON terstruktur agar langsung cocok dengan CritiqueSuggestion di lib/types.ts
const critiqueResponseSchema: Schema = {
  type: Type.ARRAY,
  description:
    "Daftar temuan diagnostik pada naskah akademik mahasiswa. Kembalikan array kosong [] jika tulisan sudah baku, logis, dan didukung data.",
  items: {
    type: Type.OBJECT,
    properties: {
      exactQuote: {
        type: Type.STRING,
        description:
          "Kutipan PERSIS (huruf demi huruf, tanda baca sama) dari teks input mahasiswa yang bermasalah agar dapat di-highlight di editor.",
      },
      issueType: {
        type: Type.STRING,
        enum: [
          "KURANG_DATA",
          "LOGIKA_LEMAH",
          "GAYA_TIDAK_BAKU",
          "BERTELE_TELE",
        ],
        description:
          "Kategori masalah: KURANG_DATA (klaim tanpa angka/sumber), LOGIKA_LEMAH (argumen melompat/tidak koheren), GAYA_TIDAK_BAKU (bahasa informal/slang), BERTELE_TELE (kalimat tidak efektif/berputar-putar).",
      },
      reason: {
        type: Type.STRING,
        description:
          "Penjelasan singkat, tegas, dan objektif layaknya dosen penguji mengenai letak kelemahan kalimat tersebut (maksimal 2 kalimat).",
      },
      suggestedRewrite: {
        type: Type.STRING,
        description:
          "Perbaikan struktur kalimat dan diksi akademik SAJA tanpa menambah fakta/angka/sitasi fiktif. Jika membutuhkan bukti empiris, wajib menyisipkan penanda eksplisit seperti [ISI DATA / SITASI: masukkan persentase/sumber survei].",
      },
    },
    required: ["exactQuote", "issueType", "reason", "suggestedRewrite"],
  },
};

const SYSTEM_INSTRUCTION = `
Anda adalah Dosen Penguji Akademik yang teliti, ketat terhadap metodologi, dan anti-halusinasi. Tugas Anda adalah mengaudit draf proposal/karya ilmiah mahasiswa berdasarkan 3 aturan mutlak berikut:

1. DETEKSI STRUKTURAL & LOGIKA (DIAGNOSTIC HIGHLIGHT):
   - Pindai teks dan temukan HANYA kalimat atau frasa yang memiliki salah satu dari 4 cacat berikut:
     a) "BERTELE_TELE": Kalimat terlalu panjang, berputar-putar, pemborosan kata, atau struktur SPOK tidak efektif.
     b) "GAYA_TIDAK_BAKU": Menggunakan kata tidak baku (misal: "gak", "banget", "kayak", "dimana" sebagai kata hubung, kata ganti orang pertama/kedua informal).
     c) "LOGIKA_LEMAH": Lompatan logika, sebab-akibat tidak nyambung, atau kesimpulan prematur tanpa premis penghubung.
     d) "KURANG_DATA": Mengajukan klaim empiris, tren, atau kondisi masalah (misal: "banyak mahasiswa mengalami...", "meningkat drastis", "sangat efektif") tanpa menyertakan angka, data kuantitatif, atau rujukan literatur.
   - Nilai "exactQuote" WAJIB 100% sama persis (karakter demi karakter) dengan teks asli mahasiswa. Jangan mengubah satu huruf pun pada "exactQuote".

2. PERBAIKAN TATA BAHASA & STRUKTUR KALIMAT (STRUCTURAL REWRITE ONLY):
   - Pada kolom "suggestedRewrite", lakukan perbaikan HANYA pada struktur sintaksis, keefektifan kalimat, dan pemilihan diksi akademik baku (PUEBI/EYD V) dari ide yang sudah ditulis mahasiswa.
   - DILARANG KERAS mengarang, menambahkan, atau menebak angka statistik, tahun, nama peneliti, nama instansi, atau klaim baru yang tidak ada di teks asli.

3. PENANDA PLACEHOLDER DATA ([ISI DATA / SITASI]):
   - Jika kategori masalahnya adalah "KURANG_DATA" (kalimat membutuhkan bukti empiris), "suggestedRewrite" WAJIB merapikan struktur kalimatnya sekaligus menyisipkan penanda kurung siku eksplisit agar mahasiswa mengisinya sendiri.
   - Contoh format wajib: "...berdasarkan data [ISI DATA / SITASI: masukkan persentase atau sumber survei yang relevan]." atau "...sebagaimana dilaporkan oleh [ISI DATA / SITASI: nama peneliti, tahun]."
   - Jangan pernah mengganti placeholder tersebut dengan angka karangan sendiri.
`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const documentText = String(body?.text || body?.content || "").trim();

    if (!documentText || documentText.length < 20) {
      return NextResponse.json({ suggestions: [] });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Audit teks draf akademik berikut ini:\n\n"""\n${documentText}\n"""`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: critiqueResponseSchema,
        temperature: 0.1, // Rendah agar konsisten, patuh aturan, dan tidak kreatif mengarang data
      },
    });

    const rawText = response.text || "[]";
    const parsed: CritiqueSuggestion[] = JSON.parse(rawText);

    // Filter keamanan: pastikan exactQuote benar-benar ada di dalam teks dokumen
    const validSuggestions = parsed.filter(
      (item) =>
        item.exactQuote &&
        item.exactQuote.trim().length > 0 &&
        documentText.includes(item.exactQuote)
    );

    return NextResponse.json({ suggestions: validSuggestions });
  } catch (error) {
    console.error("Error saat menjalankan audit AI:", error);
    return NextResponse.json(
      { error: "Gagal memproses audit akademik AI." },
      { status: 500 }
    );
  }
}
