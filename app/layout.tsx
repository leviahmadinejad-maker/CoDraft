import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CoDraft — Ruang Kerja Kolaborasi Proposal A4 Real-Time",
  description:
    "Ruang Kerja Kolaborasi Proposal Real-Time dengan Tampilan Cetak A4 Langsung, AI Dosen Penguji Inline, dan Audit Mutasi Kerja.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F1F5F9] font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
