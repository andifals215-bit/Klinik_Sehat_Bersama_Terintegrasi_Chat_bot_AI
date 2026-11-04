'use client';

import React from 'react';
import { X, BookOpen, KeyRound, ShieldAlert, Activity, CheckCircle, Volume2, Bot } from 'lucide-react';

interface GuidebookModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GuidebookModal({ isOpen, onClose }: GuidebookModalProps) {
  if (!isOpen) return null;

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
            <BookOpen className="w-5 h-5 text-yellow-300" />
            <h2 className="text-lg font-bold">Panduan Sistem & Akun Operasional Klinik Kosasih</h2>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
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
              <span>Alur Pelayanan Digital Klinik Kosasih</span>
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

