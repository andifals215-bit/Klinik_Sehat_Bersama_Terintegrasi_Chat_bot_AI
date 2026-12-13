'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { HeartPulse, Lock, User, Eye, EyeOff, AlertCircle, ArrowRight, BookOpen, UserPlus } from 'lucide-react';
import GuidebookModal from '@/components/GuidebookModal';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setErrorMsg('Harap masukkan username dan password Anda.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Terjadi kesalahan saat masuk.');
        setLoading(false);
        return;
      }

      router.push(data.redirectUrl || '/');
      router.refresh();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0e4a23] via-[#14532d] to-[#052e16] flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Background Decorative Rings */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-green-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-yellow-400/15 rounded-full blur-3xl pointer-events-none" />

      {/* Guidebook Trigger at Top Right */}
      <div className="absolute top-6 right-6">
        <button
          onClick={() => setIsGuideOpen(true)}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-yellow-300 text-xs font-semibold backdrop-blur-md border border-white/20 transition shadow-lg"
        >
          <BookOpen className="w-4 h-4 text-yellow-400" />
          <span>Panduan Akun Default</span>
        </button>
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Clinic Identity Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full overflow-hidden shadow-2xl bg-white p-1 mb-4 border-4 border-yellow-400">
            <img src="/logo.png" alt="Logo Klinik Sehat Bersama" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight drop-shadow-md">KLINIK SEHAT BERSAMA</h1>
          <p className="text-xs font-bold tracking-wider text-yellow-300 uppercase mt-1">UNTUK HIDUP SEHAT • LAMPUNG</p>
          <p className="text-xs text-green-100/80 mt-0.5">Sistem Pelayanan Klinik Digital Terintegrasi</p>
        </div>

        {/* Clean Login Card */}
        <div className="bg-white rounded-3xl p-8 shadow-2xl border border-green-100">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">Masuk ke Portal</h2>
            <p className="text-xs text-slate-500 mt-1">
              Gunakan akun resmi operasional atau akun pasien Anda untuk melanjutkan.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username Pegawai / Pasien
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi (Password)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white font-bold rounded-xl text-sm shadow-lg shadow-emerald-800/25 flex items-center justify-center space-x-2 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Masuk Sistem</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Opsi Buat Akun Khusus Pasien */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2">
            <p className="text-xs text-slate-600 font-medium">
              Pasien baru belum memiliki akun?
            </p>
            <Link
              href="/register"
              className="inline-flex items-center justify-center space-x-1.5 w-full py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-xl text-xs border border-emerald-300 transition shadow-sm"
            >
              <UserPlus className="w-4 h-4 text-emerald-700" />
              <span>Daftar sebagai Pasien Baru</span>
            </Link>
            <p className="text-[10px] text-slate-400">
              *Akun Dokter, Apoteker, & Admin tetap dikelola oleh manajemen klinik.
            </p>
          </div>
        </div>

        {/* Footer Note */}
        <p className="text-center text-xs text-slate-400 mt-6">
          © 2026 Klinik Sehat Bersama. Hak Cipta Dilindungi Undang-Undang.
        </p>
      </div>

      {/* Guidebook Modal */}
      <GuidebookModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </div>
  );
}

