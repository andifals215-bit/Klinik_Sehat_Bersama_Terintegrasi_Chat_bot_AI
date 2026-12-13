import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Klinik Sehat Bersama - Sistem Pelayanan Digital Terintegrasi',
  description: 'Aplikasi klinik terintegrasi berbasis alur digital: Pasien, Admin Loket, Dokter, dan Farmasi/Apoteker.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}

