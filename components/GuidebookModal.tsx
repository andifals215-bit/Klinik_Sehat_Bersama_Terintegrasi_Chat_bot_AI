'use client';

import React from 'react';
import {
  X,
  BookOpen,
  KeyRound,
  Activity,
  Bot,
  QrCode,
  Pill,
  Stethoscope,
  Mic,
  Send,
  Volume2,
  ClipboardCheck,
  Inbox,
  ShieldCheck,
  Ticket,
  Database,
} from 'lucide-react';

export type UserRole = 'pasien' | 'admin' | 'dokter' | 'apoteker';

interface GuidebookModalProps {
  isOpen: boolean;
  onClose: () => void;
  role?: UserRole | null;
}

interface RoleStep {
  title: string;
  description: string;
  badgeColor: string;
  icon: React.ReactNode;
}

interface RoleGuideConfig {
  title: string;
  subtitle: string;
  roleLabel: string;
  roleBadgeClass: string;
  steps: RoleStep[];
  tipTitle: string;
  tipDescription: string;
  tipIcon: React.ReactNode;
  tipContainerClass: string;
  tipTitleClass: string;
  tipTextClass: string;
}

const ROLE_GUIDES: Record<UserRole, RoleGuideConfig> = {
  pasien: {
    title: 'Panduan Penggunaan — Portal Pasien',
    subtitle: 'Langkah mudah berobat, memantau resep obat aktif, dan berkonsultasi dengan AI Clinical Assistant.',
    roleLabel: 'Pasien',
    roleBadgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    steps: [
      {
        title: 'Ambil Nomor Antrean',
        description:
          'Di panel Status Antrean Saya, klik "Ambil Nomor Antrean Baru", pilih poli/dokter tujuan, lalu isi keluhan awal Anda.',
        badgeColor: 'bg-purple-100 text-purple-700',
        icon: <Ticket className="w-3.5 h-3.5 text-purple-600" />,
      },
      {
        title: 'Tunjukkan Barcode Kedatangan',
        description:
          'Buka "Barcode Kedatangan Pasien" dan tunjukkan QR/Barcode kepada petugas Admin Loket saat tiba di klinik agar status menjadi HADIR.',
        badgeColor: 'bg-blue-100 text-blue-700',
        icon: <QrCode className="w-3.5 h-3.5 text-blue-600" />,
      },
      {
        title: 'Cek Sandbox Riwayat Obat Aktif',
        description:
          'Setelah dokter memeriksa dan apoteker memvalidasi resep, daftar obat, dosis, jam minum, dan catatan apoteker otomatis tampil di Sandbox Anda.',
        badgeColor: 'bg-emerald-100 text-emerald-700',
        icon: <Pill className="w-3.5 h-3.5 text-emerald-600" />,
      },
      {
        title: 'Tanya AI Clinical Assistant',
        description:
          'Gunakan chat AI untuk menanyakan aturan minum obat aktif Anda. Jika ada keluhan efek samping, AI otomatis meneruskannya ke Apoteker.',
        badgeColor: 'bg-amber-100 text-amber-700',
        icon: <Bot className="w-3.5 h-3.5 text-amber-600" />,
      },
    ],
    tipTitle: 'Privasi Terjaga & Eskalasi Darurat Otomatis',
    tipDescription:
      'AI Clinical Assistant hanya membaca daftar obat aktif milik Anda sendiri (Strict Patient Isolation). Jika Anda mengetik keluhan seperti pusing berat, ruam, gatal, mual, atau sesak, sistem otomatis memberi panduan pertolongan pertama dan mengirim laporan ke Apoteker dengan status HIGH_PRIORITY.',
    tipIcon: <Bot className="w-4 h-4 text-amber-700" />,
    tipContainerClass: 'bg-amber-50 border-amber-200',
    tipTitleClass: 'text-amber-900',
    tipTextClass: 'text-amber-800',
  },
  admin: {
    title: 'Panduan Penggunaan — Admin Loket',
    subtitle: 'Panduan operasional loket untuk check-in pasien, pemantauan antrean, dan layanan pesan non-medis.',
    roleLabel: 'Admin Loket',
    roleBadgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    steps: [
      {
        title: 'Scan atau Input Barcode Pasien',
        description:
          'Pada tab Antrean di panel Barcode Scanner Loket, pindai QR/Barcode pasien dengan kamera atau ketik kode token secara manual untuk check-in.',
        badgeColor: 'bg-blue-100 text-blue-700',
        icon: <QrCode className="w-3.5 h-3.5 text-blue-600" />,
      },
      {
        title: 'Pantau Daftar Antrean Hari Ini',
        description:
          'Setelah barcode valid, status pasien otomatis berubah menjadi HADIR dan masuk ke antrean Dokter. Pantau progres (Menunggu → Selesai) secara realtime.',
        badgeColor: 'bg-emerald-100 text-emerald-700',
        icon: <Activity className="w-3.5 h-3.5 text-emerald-600" />,
      },
      {
        title: 'Kelola Shared Inbox Non-Medis',
        description:
          'Buka tab Shared Inbox Non-Medis Pasien untuk menjawab pertanyaan umum/administratif seperti jadwal poli, jam operasional, atau pendaftaran.',
        badgeColor: 'bg-amber-100 text-amber-700',
        icon: <Inbox className="w-3.5 h-3.5 text-amber-600" />,
      },
      {
        title: 'Cek Referensi Data Master',
        description:
          'Gunakan tab Data Master untuk melihat Jadwal Praktik Dokter, Master Daftar Obat farmasi, serta daftar Akun Hak Akses klinik.',
        badgeColor: 'bg-purple-100 text-purple-700',
        icon: <Database className="w-3.5 h-3.5 text-purple-600" />,
      },
    ],
    tipTitle: 'Tips Operasional Loket',
    tipDescription:
      'Pastikan pasien yang baru tiba selalu melakukan check-in barcode terlebih dahulu agar namanya langsung muncul di daftar pasien HADIR pada dashboard Dokter.',
    tipIcon: <ShieldCheck className="w-4 h-4 text-blue-700" />,
    tipContainerClass: 'bg-blue-50 border-blue-200',
    tipTitleClass: 'text-blue-900',
    tipTextClass: 'text-blue-800',
  },
  dokter: {
    title: 'Panduan Penggunaan — Dokter Pemeriksa',
    subtitle: 'Panduan pemanggilan pasien, perekaman Voice Note resep berbasis AI STT, dan pengiriman e-Resep.',
    roleLabel: 'Dokter Pemeriksa',
    roleBadgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    steps: [
      {
        title: 'Panggil Pasien yang Hadir',
        description:
          'Di panel Antrean Masuk, pilih pasien berstatus HADIR lalu klik "Panggil Pasien" hingga status berubah menjadi "Sedang Diperiksa".',
        badgeColor: 'bg-emerald-100 text-emerald-700',
        icon: <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />,
      },
      {
        title: 'Rekam Voice Note Resep (STT)',
        description:
          'Klik "Mulai Rekam Suara Resep", bacakan nama obat, dosis, dan aturan pakai dengan jelas, lalu klik "Selesai Merekam" untuk transkripsi otomatis.',
        badgeColor: 'bg-blue-100 text-blue-700',
        icon: <Mic className="w-3.5 h-3.5 text-blue-600" />,
      },
      {
        title: 'Review atau Input Resep Manual',
        description:
          'Periksa Hasil Transkripsi Suara di panel Penerbitan e-Resep Digital. Anda dapat menambah, mengedit, atau menulis item obat dan catatan dokter secara manual.',
        badgeColor: 'bg-amber-100 text-amber-700',
        icon: <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" />,
      },
      {
        title: 'Kirim e-Resep ke Apoteker',
        description:
          'Klik "Kirim e-Resep ke Dashboard Apoteker". Draf resep beserta rekaman audio dokter langsung diteruskan ke tim Farmasi secara realtime.',
        badgeColor: 'bg-purple-100 text-purple-700',
        icon: <Send className="w-3.5 h-3.5 text-purple-600" />,
      },
    ],
    tipTitle: 'Tips Perekaman Voice Note NVIDIA Whisper STT',
    tipDescription:
      'Ucapkan nama obat dan aturan pakai secara terstruktur (contoh: "Paracetamol 500mg tiga kali sehari sesudah makan bila demam"). Rekaman suara asli tetap tersimpan sehingga Apoteker dapat memutarnya ulang untuk validasi ganda.',
    tipIcon: <Volume2 className="w-4 h-4 text-emerald-700" />,
    tipContainerClass: 'bg-emerald-50 border-emerald-200',
    tipTitleClass: 'text-emerald-900',
    tipTextClass: 'text-emerald-800',
  },
  apoteker: {
    title: 'Panduan Penggunaan — Farmasi / Apoteker',
    subtitle: 'Panduan validasi e-Resep dokter, penerbitan Sandbox obat pasien, dan penanganan eskalasi medis.',
    roleLabel: 'Farmasi / Apoteker',
    roleBadgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
    steps: [
      {
        title: 'Pilih Resep & Putar Audio Dokter',
        description:
          'Pada tab Verifikasi e-Resep, pilih pasien dari daftar Antrean Resep. Baca transkripsi teks dan putar rekaman suara dokter bila tersedia untuk memastikan akurasi.',
        badgeColor: 'bg-blue-100 text-blue-700',
        icon: <Volume2 className="w-3.5 h-3.5 text-blue-600" />,
      },
      {
        title: 'Atur Aturan Minum (Quick Selector)',
        description:
          'Di panel Validasi Obat & Aturan Minum, gunakan tombol cepat (3x1, 2x1, 1x1, Sesudah/Sebelum Makan) atau isi input kustom serta Catatan Apoteker.',
        badgeColor: 'bg-amber-100 text-amber-700',
        icon: <Pill className="w-3.5 h-3.5 text-amber-600" />,
      },
      {
        title: 'Terbitkan ke Sandbox Pasien',
        description:
          'Klik "Validasi & Terbitkan ke Sandbox Pasien". Daftar obat langsung aktif di portal pasien dan status antrean resep berubah menjadi SELESAI.',
        badgeColor: 'bg-emerald-100 text-emerald-700',
        icon: <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />,
      },
      {
        title: 'Tangani Shared Inbox Medis',
        description:
          'Buka tab Shared Inbox Medis jika ada notifikasi eskalasi efek samping dari AI pasien. Klik "Buka & Balas Pasien" untuk mengirim arahan medis langsung.',
        badgeColor: 'bg-red-100 text-red-700',
        icon: <Inbox className="w-3.5 h-3.5 text-red-600" />,
      },
    ],
    tipTitle: 'Prioritas Tinggi (Medical Flag)',
    tipDescription:
      'Laporan pasien dengan label HIGH_PRIORITY menandakan potensi reaksi alergi atau efek samping obat dari AI Clinical Assistant. Segera tanggapi melalui panel balas agar instruksi langsung muncul di chat pasien.',
    tipIcon: <Bot className="w-4 h-4 text-amber-700" />,
    tipContainerClass: 'bg-amber-50 border-amber-200',
    tipTitleClass: 'text-amber-900',
    tipTextClass: 'text-amber-800',
  },
};

export default function GuidebookModal({ isOpen, onClose, role }: GuidebookModalProps) {
  if (!isOpen) return null;

  const roleGuide = role ? ROLE_GUIDES[role] : null;

  const credentials = [
    { role: 'Admin Loket', name: 'Siti Aminah, A.Md.RMIK', user: 'admin', pass: 'demo123', color: 'bg-amber-50 text-amber-800 border-amber-300' },
    { role: 'Dokter', name: 'dr. Hendra Pratama, Sp.PD', user: 'dokter', pass: 'demo123', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
    { role: 'Apoteker', name: 'apt. Rina Marina, S.Farm', user: 'apoteker', pass: 'demo123', color: 'bg-orange-50 text-orange-800 border-orange-300' },
    { role: 'Pasien', name: 'Budi Santoso', user: 'pasien', pass: 'demo123', color: 'bg-green-50 text-green-800 border-green-300' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-700 via-green-600 to-emerald-800 text-white flex items-center justify-between border-b-4 border-yellow-400">
          <div className="flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-yellow-300 shrink-0" />
            <h2 className="text-lg font-bold">
              {roleGuide ? roleGuide.title : 'Panduan Sistem & Akun Operasional Klinik Sehat Bersama'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {roleGuide ? (
          <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <p className="text-xs text-slate-600 leading-relaxed">{roleGuide.subtitle}</p>
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${roleGuide.roleBadgeClass}`}>
                Role: {roleGuide.roleLabel}
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900 flex items-center space-x-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Langkah Penggunaan Dashboard {roleGuide.roleLabel}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {roleGuide.steps.map((step, index) => (
                  <div key={index} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="font-semibold text-slate-900 text-xs flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${step.badgeColor}`}>
                          {index + 1}
                        </span>
                        <span>{step.title}</span>
                      </div>
                      {step.icon}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-4 rounded-xl border space-y-1.5 ${roleGuide.tipContainerClass}`}>
              <div className={`flex items-center space-x-2 font-semibold text-xs ${roleGuide.tipTitleClass}`}>
                {roleGuide.tipIcon}
                <span>{roleGuide.tipTitle}</span>
              </div>
              <p className={`text-xs leading-relaxed ${roleGuide.tipTextClass}`}>
                {roleGuide.tipDescription}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-700">
            {/* Akun Default */}
            <div>
              <div className="flex items-center space-x-2 text-slate-900 font-semibold mb-3">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <span>Akun Default Operasional (Siap Digunakan)</span>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Nama Pegawai / Pasien</th>
                      <th className="py-2.5 px-3">Username</th>
                      <th className="py-2.5 px-3">Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-mono">
                    {credentials.map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-sans">
                          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${c.color}`}>
                            {c.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-sans font-medium text-slate-800">{c.name}</td>
                        <td className="py-2.5 px-3 font-semibold text-emerald-700">{c.user}</td>
                        <td className="py-2.5 px-3 text-slate-600">{c.pass}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Alur Kerja Cepat */}
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900 flex items-center space-x-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Alur Pelayanan Digital Klinik Sehat Bersama</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-900 text-xs flex items-center space-x-1.5">
                    <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-[10px]">1</span>
                    <span>Pasien (Ambil Tiket)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Pasien login di <code>/pasien</code>, mengambil nomor antrean, dan menerima QR Barcode kedatangan.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-900 text-xs flex items-center space-x-1.5">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[10px]">2</span>
                    <span>Admin Loket (Check-in)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Admin memindai Barcode pasien menggunakan kamera atau input cepat untuk mengubah status menjadi <strong>HADIR</strong>.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-900 text-xs flex items-center space-x-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px]">3</span>
                    <span>Dokter (Voice Note STT)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Dokter memeriksa dan merekam suara Voice Note resep. NVIDIA STT Whisper otomatis mengubahnya jadi draf digital.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-900 text-xs flex items-center space-x-1.5">
                    <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[10px]">4</span>
                    <span>Apoteker (Sandbox Obat)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Apoteker mendengarkan audio, memilih aturan minum cepat (3x1, dsb), lalu menerbitkannya ke Sandbox Pasien.
                  </p>
                </div>
              </div>
            </div>

            {/* AI Clinical Guard */}
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="flex items-center space-x-2 text-amber-900 font-semibold text-xs">
                <Bot className="w-4 h-4 text-amber-700" />
                <span>AI Clinical Assistant & Strict Patient Isolation</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                AI hanya dapat membaca riwayat obat aktif pasien yang sedang login (Strict Isolation). Jika pasien menyampaikan keluhan efek samping (seperti ruam, gatal, mual, pusing), AI otomatis memberikan pesan pertolongan pertama dan <strong>mengeskalasi pesan ke Shared Inbox Apoteker dengan label HIGH_PRIORITY (Medical Flag)</strong>.
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold hover:bg-slate-900 transition"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
}
