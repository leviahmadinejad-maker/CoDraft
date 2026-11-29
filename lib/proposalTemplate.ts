import type { TemplateId } from "./types";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function buildInitialProposalHtml(
  roomTitle: string,
  templateId: TemplateId
): string {
  const safeTitle = escapeHtml(roomTitle.trim() || "Proposal Proyek Tanpa Judul");

  if (templateId === "blank") {
    return `<h1>${safeTitle}</h1><p></p>`;
  }

  return `
<h1>${safeTitle}</h1>
<p><em>Proposal Proyek Inovasi &amp; Implementasi Teknis • Disusun di CoDraft</em></p>

<h2>A. Identitas Proyek &amp; Tim</h2>
<table>
  <thead>
    <tr>
      <th>Atribut</th>
      <th>Keterangan</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Judul Proyek</td>
      <td>${safeTitle}</td>
    </tr>
    <tr>
      <td>Nama Tim</td>
      <td>[Tuliskan nama tim di sini...]</td>
    </tr>
    <tr>
      <td>Kategori Kasus</td>
      <td>[Contoh: Smart City / EdTech / HealthTech / FinTech]</td>
    </tr>
    <tr>
      <td>Anggota Tim &amp; Peran</td>
      <td>[Ketua: Nama (Peran) • Anggota 1: Nama (Peran) • Anggota 2: Nama (Peran)]</td>
    </tr>
  </tbody>
</table>

<h2>BAGIAN I: PROBLEM UNDERSTANDING</h2>
<h3>A. Latar Belakang &amp; Konteks Masalah</h3>
<p>[Uraikan konteks masalah, 3–4 hambatan utama, dan target pengguna di sini...]</p>

<h3>B. Landasan Teori &amp; Bukti Empiris</h3>
<p>[Masukkan teori pendukung serta data survei atau observasi lapangan...]</p>

<h3>C. Analisis Kompetitor</h3>
<table>
  <thead>
    <tr>
      <th>Solusi / Kompetitor</th>
      <th>Kelebihan</th>
      <th>Kelemahan</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>[Kompetitor A]</td>
      <td>[Tuliskan keunggulan utama...]</td>
      <td>[Tuliskan celah yang belum teratasi...]</td>
    </tr>
    <tr>
      <td>[Kompetitor B]</td>
      <td>[Tuliskan keunggulan utama...]</td>
      <td>[Tuliskan celah yang belum teratasi...]</td>
    </tr>
  </tbody>
</table>

<h2>BAGIAN II: SOLUTION DESIGN</h2>
<h3>A. Nilai yang Ditawarkan &amp; Fitur Pembeda</h3>
<p>[Jelaskan solusi utama, keunggulan kompetitif, dan dampak terukur...]</p>

<h3>B. Ruang Lingkup Proyek</h3>
<table>
  <thead>
    <tr>
      <th>In-Scope (MVP)</th>
      <th>Out-of-Scope</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>[Fitur inti yang wajib selesai pada tahap MVP...]</td>
      <td>[Fitur lanjutan yang ditunda untuk fase berikutnya...]</td>
    </tr>
    <tr>
      <td>[Integrasi atau validasi utama...]</td>
      <td>[Integrasi eksternal di luar lingkup awal...]</td>
    </tr>
  </tbody>
</table>

<h3>C. Alur Pengguna &amp; Fitur Inti</h3>
<p>[Tuliskan langkah alur penggunaan dan tabel fitur inti...]</p>

<h2>BAGIAN III: TECHNICAL FEASIBILITY</h2>
<h3>A. Alur Sistem &amp; Arsitektur Data</h3>
<p>[Jelaskan alur kerja sistem, alur data, dan penanganan kondisi gagal...]</p>

<h3>B. Tumpukan Teknologi, Sumber Data &amp; Privasi</h3>
<table>
  <thead>
    <tr>
      <th>Kategori</th>
      <th>Teknologi</th>
      <th>Fungsi</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Frontend &amp; Kolaborasi</td>
      <td>[Contoh: Next.js, TypeScript, Yjs]</td>
      <td>[Antarmuka pengguna dan sinkronisasi real-time...]</td>
    </tr>
    <tr>
      <td>Backend &amp; AI</td>
      <td>[Contoh: API Route, Gemini API]</td>
      <td>[Pemrosesan logika bisnis dan evaluasi otomatis...]</td>
    </tr>
    <tr>
      <td>Keamanan &amp; Privasi</td>
      <td>[Contoh: Enkripsi lokal &amp; audit hash]</td>
      <td>[Perlindungan data pengguna dan integritas dokumen...]</td>
    </tr>
  </tbody>
</table>

<h2>BAGIAN IV: EXECUTION AND VALIDATION</h2>
<h3>A. Linimasa Pengembangan &amp; Pembagian Tugas</h3>
<p>[Rincikan tahapan pengerjaan dan kontribusi masing-masing anggota...]</p>

<h3>B. Rencana &amp; Hasil Validasi</h3>
<p>[Tuliskan hipotesis, metode pengujian, dan metrik hasil uji coba...]</p>

<h3>C. Analisis Risiko &amp; Mitigasi</h3>
<table>
  <thead>
    <tr>
      <th>Kategori Risiko</th>
      <th>Deskripsi Risiko</th>
      <th>Strategi Mitigasi</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Teknis</td>
      <td>[Contoh: Latensi sinkronisasi atau kegagalan API...]</td>
      <td>[Contoh: Fallback lokal &amp; persistensi IndexedDB...]</td>
    </tr>
    <tr>
      <td>Adopsi Pengguna</td>
      <td>[Contoh: Kurva belajar pengguna baru...]</td>
      <td>[Contoh: Antarmuka zero-clutter dan templat siap isi...]</td>
    </tr>
  </tbody>
</table>

<h3>D. Keberlanjutan, Daftar Pustaka &amp; Pernyataan Orisinalitas</h3>
<p>[Cantumkan keberlanjutan proyek, referensi, dan pernyataan orisinalitas tim...]</p>
`.trim();
}
