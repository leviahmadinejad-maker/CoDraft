# CoDraft

> Ruang Kerja Kolaborasi Proposal Real-Time dengan Tampilan Cetak A4 Langsung, AI Dosen Penguji Inline, dan Audit Mutasi Kerja.

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](./LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-14%2B-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Yjs](https://img.shields.io/badge/CRDT-Yjs%20%2B%20IndexedDB-emerald)

## Fitur Utama

1. **Zero-Clutter Visual & Direct View Print (A4 WYSIWYG)**
   - Mengetik langsung di atas lembar kertas A4 (`210mm × 297mm` / `max-w-[794px]`) dengan margin `25mm`, bayangan kertas lembut, dan garis pemisah halaman otomatis.
   - Antarmuka ringkas berupa *floating bar* tipis di atas dan *format pill* melayang di bawah (`H1`, `H2`, `B`, `I`, `List`, `Tabel`).
2. **Instant Entry (< 10 Detik) & Templat Proposal Siap Isi**
   - Masuk cukup dengan Nama Tampilan, Judul Proposal, dan pilih **Proposal Proyek (Standar Kompetisi)** (lengkap dengan Bagian I–IV dan tabel siap isi) atau **Lembar Kosong A4**.
3. **Kolaborasi Real-Time Tanpa Server Eksternal**
   - Menggunakan **Yjs (`Y.Doc`)**, **`y-indexeddb`** (persistensi lokal otomatis di browser), dan **`BroadcastChannel` API** (`codraft-room-${roomId}`) untuk sinkronisasi instan antar-tab/jendela browser lengkap dengan *live presence avatars* & *cursor*.
4. **AI Dosen Penguji Inline (*Highlight + One-Click Rewrite*)**
   - Didukung `@google/generative-ai` (`gemini-2.5-flash`) via `POST /api/critique` dengan **Fallback Cerdas Lokal** (tetap berjalan mulus tanpa `GEMINI_API_KEY`).
   - Menandai kalimat bermasalah langsung di atas kertas A4 (`KURANG_DATA`, `LOGIKA_LEMAH`, `GAYA_TIDAK_BAKU`, `BERTELE_TELE`). Klik sorotan untuk melihat alasan singkat dan menerapkan saran penulisan baku dengan 1 klik (**Terapkan** / **Abaikan**).
5. **Audit Mutasi Kerja & Cetak PDF Bersih**
   - Merekam mutasi kerja secara senyap setiap 6 detik ke `Y.Array('mutationLogs')` selama sesi berlangsung.
   - Saat Host mengakhiri sesi, editor dikunci dan laporan mutasi bergaya mutasi rekening ditampilkan beserta **Session Integrity Hash (SHA-256)** via Web Crypto API.
   - Cetak PDF (`window.print()`) otomatis menyembunyikan seluruh UI mengambang dan warna sorotan AI, menghasilkan dokumen A4 bersih beserta lampiran mutasi kerja di halaman akhir.

---

## Arsitektur CRDT & AI Reviewer

```text
Tab A (Host) ──▶ Tiptap Editor ──▶ Y.Doc (CRDT) ──▶ y-indexeddb (Persistensi Lokal)
                                        │
                                        ▼ (BroadcastChannel: codraft-room-{roomId})
Tab B (Peer) ◀── Tiptap Editor ◀── Y.Doc (CRDT) ◀── Awareness (Presence & Cursor)

Kertas A4 ──▶ POST /api/critique ──▶ Gemini 2.5 Flash (atau Smart Local Fallback)
                                        │
                                        ▼
                            CritiqueHighlight Mark (<mark>) + Popover "Terapkan"
```

---

## Instalasi & Menjalankan Lokal

### 1. Kloning & Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment (Opsional)

Salin `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Isi `GEMINI_API_KEY=` dengan API key Google Gemini Anda. Jika dikosongkan, **CoDraft** otomatis memakai **Fallback Cerdas Lokal** agar fitur *AI Dosen Penguji* tetap langsung berjalan saat demo.

### 3. Jalankan Server Pengembangan

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

---

## Cara Uji Coba Kolaborasi 2 Tab Browser

1. Buka `http://localhost:3000` di **Tab 1**, isi Nama Tampilan & Judul Proposal, pilih templat **Proposal Proyek (Standar Kompetisi)**, lalu klik **Mulai**.
2. Salin URL `/room/[roomId]` dari tombol **Salin Tautan** di *floating bar* atas.
3. Buka **Tab 2** (pada browser yang sama) dengan URL tersebut. Tab 2 akan menampilkan **Join Modal** untuk mengisi Nama Tampilan sebagai anggota (`isHost: false`).
4. Ketik di Tab 1 dan amati perubahan teks, avatar *presence*, dan kursor kolaborator muncul real-time di Tab 2 melalui `BroadcastChannel` + `Y.Doc`.
5. Klik tombol **Dosen Penguji** untuk memunculkan sorotan inline di kertas A4, lalu klik teks yang ter-highlight dan tekan **Terapkan**.
6. Pada Tab 1 (Host), klik **Selesai & Mutasi** untuk mengunci sesi, meninjau tabel mutasi beserta hash SHA-256, dan mencetak PDF melalui **Cetak / Simpan PDF**.

---

## Deploy ke Vercel

CoDraft dirancang *zero external server* dan siap langsung di-deploy ke Vercel:

1. Push repositori ini ke GitHub/GitLab/Bitbucket.
2. Impor proyek ke [Vercel](https://vercel.com/new).
3. Tambahkan Environment Variable `GEMINI_API_KEY` di dashboard Vercel (opsional; fallback lokal tetap aktif bila kosong).
4. Klik **Deploy**.

---

## Lisensi

Proyek ini dilisensikan di bawah [MIT License](./LICENSE) — Copyright © 2026 Tim Batavia - CoDraft Contributors.
