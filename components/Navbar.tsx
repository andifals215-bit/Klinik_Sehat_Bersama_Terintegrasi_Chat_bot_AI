'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, BookOpen, HeartPulse, User } from 'lucide-react';
import GuidebookModal from './GuidebookModal';

interface NavbarProps {
  user?: {
    username: string;
    fullName: string;
    role: 'pasien' | 'admin' | 'dokter' | 'apoteker';
  } | null;
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };

  const roleBadges: Record<string, { label: string; class: string }> = {
    pasien: { label: 'Pasien', class: 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold' },
    admin: { label: 'Admin Loket', class: 'bg-amber-100 text-amber-800 border-amber-300 font-semibold' },
    dokter: { label: 'Dokter Pemeriksa', class: 'bg-brand-100 text-brand-800 border-brand-300 font-semibold' },
    apoteker: { label: 'Farmasi / Apoteker', class: 'bg-orange-100 text-orange-800 border-orange-300 font-semibold' },
  };

  const currentRole = user?.role ? roleBadges[user.role] : null;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full overflow-hidden shadow-md border-2 border-emerald-500 bg-white flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="Logo Klinik Sehat Bersama" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-lg text-emerald-950 tracking-tight">KLINIK SEHAT BERSAMA</span>
                <span className="hidden sm:inline-block px-2.5 py-0.5 text-[10px] uppercase font-black tracking-wider rounded-full bg-emerald-600 text-white shadow-sm">
                  Digital Care
                </span>
              </div>
              <p className="text-[11px] text-emerald-700/80 font-medium hidden sm:block">Sistem Pelayanan Klinik Terintegrasi Lampung</p>
            </div>
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center space-x-3">
            {/* Tombol Panduan Sistem */}
            <button
              onClick={() => setIsGuideOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition"
            >
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Panduan Sistem</span>
            </button>

            {/* User Info & Role Badge */}
            {user && (
              <div className="hidden md:flex items-center space-x-2.5 pl-2 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
                  <User className="w-4 h-4" />
                </div>
                <div className="text-left text-xs">
                  <p className="font-semibold text-slate-800 line-clamp-1">{user.fullName}</p>
                  {currentRole && (
                    <span className={`inline-block px-1.5 py-0.2 rounded border text-[10px] font-medium ${currentRole.class}`}>
                      {currentRole.label}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Logout Button */}
            {user && (
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                title="Keluar dari sistem"
                className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition border border-transparent hover:border-red-100"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Guidebook Modal */}
      <GuidebookModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} role={user?.role} />
    </>
  );
}

