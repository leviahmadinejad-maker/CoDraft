# Panduan Kontribusi CoDraft

Terima kasih telah tertarik berkontribusi pada **CoDraft**! Proyek ini bersifat *open-source* di bawah lisensi MIT dan terbuka untuk perbaikan bug, peningkatan UI/UX A4, serta pengembangan fitur kolaborasi dan evaluasi naskah.

## Cara Berkontribusi

1. **Fork** repositori ini ke akun GitHub Anda.
2. Buat *branch* baru dari `main` untuk fitur atau perbaikan Anda:
   ```bash
   git checkout -b feat/nama-fitur-anda
   ```
3. Instal dependensi dan jalankan server lokal:
   ```bash
   npm install
   npm run dev
   ```
4. Pastikan tidak ada error TypeScript, lint, atau build sebelum membuat Pull Request:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
5. Buat **Pull Request** dengan deskripsi jelas mengenai perubahan yang dilakukan serta langkah pengujiannya.

## Pedoman Kode & Desain

- **Bahasa & Gaya:** Gunakan TypeScript (`strict: true`) dan komponen fungsional React (Next.js App Router).
- **Zero-Clutter Visual:** Hindari penambahan sidebar statis, banner instruksi panjang, atau elemen UI yang mengganggu fokus mengetik di atas kanvas kertas A4.
- **Zero External Server:** Pertahankan arsitektur sinkronisasi lokal berbasis `Y.Doc`, `y-indexeddb`, dan `BroadcastChannel` tanpa ketergantungan server WebSocket terpisah.
- **Print-Safe:** Pastikan elemen UI baru yang bukan bagian dari dokumen memakai kelas `.no-print` agar tidak ikut tercetak saat `window.print()`.

## Melaporkan Bug

Silakan buka *Issue* baru dengan menyertakan:
- Deskripsi singkat bug dan perilaku yang diharapkan.
- Langkah reproduksi (termasuk apakah terjadi saat kolaborasi multi-tab).
- Versi browser dan log konsol jika ada.
