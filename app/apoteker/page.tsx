'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import {
  Pill,
  Volume2,
  CheckCircle,
  AlertTriangle,
  Clock,
  Sparkles,
  Inbox,
  Send,
  Check,
  Info,
  RefreshCw,
  FileText,
  ShieldAlert,
  MessageSquare,
} from 'lucide-react';

export default function ApotekerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);
  const selectedPrescriptionRef = useRef<any>(null);
  const [inboxItems, setInboxItems] = useState<any[]>([]);

  // Form State untuk penyesuaian resep oleh apoteker
  const [editedItems, setEditedItems] = useState<any[]>([]);
  const [pharmacistNotes, setPharmacistNotes] = useState('');
  const [validating, setValidating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Shared Inbox State
  const [activeTab, setActiveTab] = useState<'resep' | 'inbox'>('resep');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const fetchUserData = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch {}
  };

  const fetchPrescriptions = async () => {
    try {
      const res = await fetch('/api/prescriptions');
      if (res.ok) {
        const data = await res.json();
        const list = data.prescriptions || [];
        setPrescriptions(list);
        
        // HANYA pilih otomatis di awal jika belum pernah ada resep yang dipilih
        // Ini menjaga agar tulisan yang sedang diketik apoteker TIDAK TERHAPUS oleh polling interval
        if (!selectedPrescriptionRef.current && list.length > 0) {
          handleSelectPrescription(list[0], true);
        }
      }
    } catch {}
  };

  const fetchInbox = async () => {
    try {
      const res = await fetch('/api/shared-inbox?role=apoteker');
      if (res.ok) {
        const data = await res.json();
        setInboxItems(data.inbox || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchUserData();
    fetchPrescriptions();
    fetchInbox();

    const interval = setInterval(() => {
      fetchPrescriptions();
      fetchInbox();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectPrescription = (presc: any, forceReset = false) => {
    // Cegah reset jika resep yang diklik adalah resep yang sedang aktif diedit
    if (!forceReset && selectedPrescriptionRef.current?.id === presc.id) {
      return;
    }
    setSelectedPrescription(presc);
    selectedPrescriptionRef.current = presc;
    setEditedItems(JSON.parse(JSON.stringify(presc.items || [])));
    setPharmacistNotes(presc.pharmacist_notes || 'Telah diverifikasi dan siap diserahkan.');
  };

  // Handle custom input & Quick Selector Aturan Minum Obat
  const handleItemTextChange = (index: number, field: string, value: string) => {
    setEditedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleQuickSelect = (index: number, type: 'freq' | 'timing' | 'notes', value: string) => {
    setEditedItems((prev) => {
      const copy = [...prev];
      if (type === 'freq') copy[index].frequency = value;
      if (type === 'timing') copy[index].timing = value;
      if (type === 'notes') {
        const current = (copy[index].notes || '').trim();
        if (!current) {
          copy[index].notes = value;
        } else if (current.includes(value)) {
          // Jika sudah ada, jangan hapus atau gandakan
          return prev;
        } else {
          // Tambahkan kalimat ke kalimat yang sudah ada tanpa menghapus
          copy[index].notes = `${current}, ${value}`;
        }
      }
      return copy;
    });
  };

  const handleClearItemNotes = (index: number) => {
    setEditedItems((prev) => {
      const copy = [...prev];
      copy[index].notes = '';
      return copy;
    });
  };

  const handleCompletePrescription = async () => {
    if (!selectedPrescription) return;
    setValidating(true);
    setSuccessMsg('');

    try {
      const res = await fetch('/api/prescriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedPrescription.id,
          items: editedItems,
          pharmacistNotes,
          status: 'SELESAI',
        }),
      });

      if (res.ok) {
        setSuccessMsg(`Resep untuk ${selectedPrescription.patient_name} berhasil divalidasi & diterbitkan ke Sandbox Pasien!`);
        fetchPrescriptions();
      }
    } catch {
      alert('Gagal memvalidasi resep.');
    } finally {
      setValidating(false);
    }
  };

  const handleSendInboxReply = async (id: string) => {
    if (!replyText.trim()) return;
    try {
      const res = await fetch('/api/shared-inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          message: replyText.trim(),
        }),
      });

      if (res.ok) {
        setReplyText('');
        fetchInbox();
      }
    } catch {
      alert('Gagal mengirim balasan ke pasien.');
    }
  };

  const handleCloseInboxSession = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menyelesaikan sesi percakapan dengan pasien ini?')) return;
    try {
      const res = await fetch('/api/shared-inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action: 'resolve',
          notes: replyText.trim() || 'Konsultasi keluhan efek samping telah selesai ditangani oleh Apoteker.',
        }),
      });

      if (res.ok) {
        setResolvingId(null);
        setReplyText('');
        fetchInbox();
      }
    } catch {
      alert('Gagal menyelesaikan tiket.');
    }
  };

  const urgentInboxCount = inboxItems.filter((i) => !i.is_resolved && i.priority === 'HIGH_PRIORITY').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Urgent High Priority Alert Banner if Medical Flag is present */}
        {urgentInboxCount > 0 && (
          <div className="p-4 bg-red-600 text-white rounded-3xl shadow-xl flex items-center justify-between animate-bounce">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/20 rounded-xl">
                <ShieldAlert className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm uppercase tracking-wide">
                  Peringatan Darurat Medis ({urgentInboxCount} Keluhan Pasien)
                </h3>
                <p className="text-xs text-red-100">
                  Pasien melaporkan keluhan efek samping/alergi obat melalui AI Assistant. Harap segera berikan arahan.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('inbox')}
              className="px-4 py-2 bg-white text-red-700 hover:bg-red-50 rounded-xl text-xs font-bold transition flex-shrink-0"
            >
              Buka Kotak Masuk Medis
            </button>
          </div>
        )}

        {/* Dashboard Title & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Dashboard Farmasi & Apoteker
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Verifikasi resep dokter, audio Voice Note, Quick Selector aturan pakai, dan tanggapan Shared Inbox Medis.
            </p>
          </div>

          <div className="flex items-center space-x-1.5 p-1 bg-slate-200/80 rounded-2xl">
            <button
              onClick={() => setActiveTab('resep')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'resep' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verifikasi e-Resep ({prescriptions.filter((p) => p.status !== 'SELESAI').length})
            </button>

            <button
              onClick={() => setActiveTab('inbox')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'inbox' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Shared Inbox Medis</span>
              {urgentInboxCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {urgentInboxCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between animate-in fade-in">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold">{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg('')} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
          </div>
        )}

        {/* TAB 1: VERIFIKASI RESEP DOKTER */}
        {activeTab === 'resep' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Daftar Resep Masuk: 4 Kolom */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900 text-base">Antrean Resep</h2>
                      <p className="text-xs text-slate-500">Dari ruang periksa dokter</p>
                    </div>
                  </div>
                  <button onClick={fetchPrescriptions} className="p-2 text-slate-400 hover:text-slate-700">
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  {prescriptions.map((presc) => {
                    const isSelected = selectedPrescription?.id === presc.id;
                    const isDone = presc.status === 'SELESAI';
                    return (
                      <div
                        key={presc.id}
                        onClick={() => {
                          if (selectedPrescription?.id !== presc.id) {
                            handleSelectPrescription(presc, true);
                          }
                        }}
                        className={`p-4 rounded-2xl border cursor-pointer transition ${
                          isSelected
                            ? 'bg-amber-50/60 border-amber-300 ring-2 ring-amber-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-slate-900 text-sm">{presc.patient_name}</h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDone ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {presc.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Dokter: {presc.doctor_name}
                        </p>
                        <div className="mt-2 text-[11px] text-slate-600 font-mono bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 flex items-center justify-between">
                          <span>{presc.items?.length || 0} Item Obat</span>
                          {presc.audio_url && (
                            <span className="text-amber-700 font-bold flex items-center space-x-1">
                              <Volume2 className="w-3 h-3" />
                              <span>Audio Tersedia</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Detail Resep & Quick Selector: 8 Kolom */}
            <div className="lg:col-span-8">
              {selectedPrescription ? (
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
                    <div>
                      <h2 className="font-bold text-slate-900 text-lg">
                        Verifikasi Resep: {selectedPrescription.patient_name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Dokter Penanggung Jawab: {selectedPrescription.doctor_name}
                      </p>
                    </div>

                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-semibold">
                      ID: {selectedPrescription.id.slice(0, 8)}
                    </span>
                  </div>

                  {/* Audio Player Voice Note Dokter */}
                  {selectedPrescription.audio_url && (
                    <div className="p-4 bg-slate-900 text-white rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-900 flex items-center justify-center font-bold">
                          <Volume2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-amber-300">Rekaman Suara Voice Note Dokter</div>
                          <p className="text-[11px] text-slate-300">Dengarkan instruksi asli dokter untuk konfirmasi</p>
                        </div>
                      </div>
                      <audio src={selectedPrescription.audio_url} controls className="h-8" />
                    </div>
                  )}

                  {/* Transkrip AI Speech-to-Text */}
                  {selectedPrescription.raw_transcript && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700">
                      <strong className="text-slate-900">Transkrip Suara (STT):</strong> &quot;{selectedPrescription.raw_transcript}&quot;
                    </div>
                  )}

                  {/* DAFTAR OBAT & QUICK SELECTOR */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Validasi Obat & Aturan Minum (Quick Selector & Input Kustom)
                      </label>
                      <span className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 font-medium">
                        Apoteker dapat mengetik kalimat bebas & memilih tombol cepat
                      </span>
                    </div>

                    <div className="space-y-4">
                      {editedItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-5 bg-slate-50/90 border border-slate-200 rounded-2xl space-y-4 hover:border-amber-300 transition"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-slate-900 text-sm">
                                {item.medicine_name} ({item.qty} pcs)
                              </span>
                              <span className="block text-[11px] text-slate-500 mt-0.5">
                                Sesuaikan aturan atau ketik instruksi khusus untuk pasien ini
                              </span>
                            </div>
                            <div className="flex items-center space-x-2 text-xs">
                              <span className="font-semibold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                                {item.frequency || 'Belum diatur'}
                              </span>
                              <span className="font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                                {item.timing || 'Belum diatur'}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200/80">
                            {/* Frekuensi Minum */}
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                Frekuensi Aturan Minum
                              </label>
                              <input
                                type="text"
                                value={item.frequency || ''}
                                onChange={(e) => handleItemTextChange(idx, 'frequency', e.target.value)}
                                placeholder="cth: 3x1 atau 1 tablet setiap 8 jam"
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                              />
                              <div className="flex flex-wrap gap-1 pt-1">
                                {['3x1', '2x1', '1x1', '4x1', 'Bila Perlu'].map((freq) => (
                                  <button
                                    key={freq}
                                    type="button"
                                    onClick={() => handleQuickSelect(idx, 'freq', freq)}
                                    className={`px-2 py-0.5 rounded-lg font-mono text-[11px] transition ${
                                      item.frequency === freq
                                        ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-900'
                                    }`}
                                  >
                                    {freq}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Waktu Konsumsi / Timing */}
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                Waktu Konsumsi
                              </label>
                              <input
                                type="text"
                                value={item.timing || ''}
                                onChange={(e) => handleItemTextChange(idx, 'timing', e.target.value)}
                                placeholder="cth: Sesudah Makan atau Sebelum Tidur"
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                              />
                              <div className="flex flex-wrap gap-1 pt-1">
                                {['Sesudah Makan', 'Sebelum Makan', 'Malam Sebelum Tidur', 'Bersama Makanan'].map((time) => (
                                  <button
                                    key={time}
                                    type="button"
                                    onClick={() => handleQuickSelect(idx, 'timing', time)}
                                    className={`px-2 py-0.5 rounded-lg text-[11px] transition ${
                                      item.timing === time
                                        ? 'bg-emerald-600 text-white font-bold shadow-sm'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
                                    }`}
                                  >
                                    {time}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Catatan / Aturan Khusus Obat Ini */}
                          <div className="space-y-1.5 pt-2 border-t border-slate-200/60">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                              <span>Aturan & Catatan Khusus Obat Ini (Muncul di Sandbox)</span>
                              <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-normal">Bisa ketik kalimat bebas</span>
                            </label>
                            <input
                              type="text"
                              value={item.notes || ''}
                              onChange={(e) => handleItemTextChange(idx, 'notes', e.target.value)}
                              placeholder="Ketik catatan khusus (cth: Habiskan dalam 5 hari, jangan diminum bersama susu)..."
                              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-purple-500 focus:outline-none"
                            />
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[10px] text-slate-400 font-medium">Tambah Pilihan:</span>
                              {['Habiskan', 'Bila demam saja', 'Kocok dahulu', 'Bila nyeri', 'Beri jeda 2 jam dengan susu'].map((note) => (
                                <button
                                  key={note}
                                  type="button"
                                  onClick={() => handleQuickSelect(idx, 'notes', note)}
                                  className={`px-2.5 py-0.5 rounded-lg text-[11px] transition ${
                                    (item.notes || '').includes(note)
                                      ? 'bg-purple-600 text-white font-bold'
                                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-purple-50 hover:text-purple-900'
                                  }`}
                                >
                                  + {note}
                                </button>
                              ))}
                              {item.notes && (
                                <button
                                  type="button"
                                  onClick={() => handleClearItemNotes(idx)}
                                  className="px-2 py-0.5 rounded-lg text-[10px] text-rose-600 hover:bg-rose-50 border border-rose-200 transition font-medium"
                                >
                                  Bersihkan
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Catatan Tambahan Apoteker ke Sandbox */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Catatan Tambahan & Anjuran Umum Apoteker (Akan Muncul di Sandbox Pasien)
                      </label>
                      {pharmacistNotes && (
                        <button
                          type="button"
                          onClick={() => setPharmacistNotes('')}
                          className="text-[11px] text-rose-600 hover:underline font-medium"
                        >
                          Kosongkan Catatan
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={pharmacistNotes}
                      onChange={(e) => setPharmacistNotes(e.target.value)}
                      placeholder="Ketik pesan atau anjuran untuk pasien (cth: Minum air putih hangat yang banyak, hindari makanan berlemak, segera konsultasi jika timbul reaksi alergi)..."
                      className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:ring-2 focus:ring-amber-500 focus:outline-none focus:bg-white transition"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-400 font-medium">Tambah Template:</span>
                      {[
                        'Telah diverifikasi dan siap diserahkan.',
                        'Habiskan seluruh antibiotik sesuai anjuran.',
                        'Hindari konsumsi susu selama 2 jam setelah minum obat.',
                        'Perbanyak minum air putih hangat dan istirahat cukup.',
                      ].map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() =>
                            setPharmacistNotes((prev) => {
                              const trimmed = (prev || '').trim();
                              if (!trimmed) return tpl;
                              if (trimmed.includes(tpl)) return trimmed;
                              return `${trimmed}\n${tpl}`;
                            })
                          }
                          className="px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-medium transition"
                        >
                          + {tpl.slice(0, 32)}...
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Action Button: Validasi & Terbitkan ke Sandbox */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                    <button
                      onClick={handleCompletePrescription}
                      disabled={validating || selectedPrescription.status === 'SELESAI'}
                      className="px-6 py-3 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 text-slate-950 font-bold rounded-2xl text-xs shadow-lg shadow-amber-500/20 transition flex items-center space-x-2"
                    >
                      <CheckCircle className="w-4 h-4 text-slate-900" />
                      <span>
                        {selectedPrescription.status === 'SELESAI'
                          ? 'Resep Telah Selesai Diterbitkan'
                          : 'Validasi & Terbitkan ke Sandbox Pasien'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center text-slate-400 border border-slate-200">
                  Pilih resep pada daftar di sebelah kiri untuk melihat detail.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SHARED INBOX MEDIS (HIGH PRIORITY MEDICAL FLAGGING) */}
        {activeTab === 'inbox' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
            <div className="flex items-center space-x-2.5 pb-4 border-b border-slate-100 mb-6">
              <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">Shared Inbox Medis (Eskalasi Efek Samping Obat)</h2>
                <p className="text-xs text-slate-500">
                  Pertanyaan kritis dan keluhan efek samping obat dari pasien yang dialihkan secara otomatis oleh AI
                </p>
              </div>
            </div>

            {inboxItems.length > 0 ? (
              <div className="space-y-4">
                {inboxItems.map((item) => {
                  const isHighPriority = item.priority === 'HIGH_PRIORITY';
                  return (
                    <div
                      key={item.id}
                      className={`p-5 rounded-2xl border transition ${
                        item.is_resolved
                          ? 'bg-slate-50/60 border-slate-200'
                          : isHighPriority
                          ? 'bg-red-50/50 border-red-300 ring-1 ring-red-500/20 shadow-sm'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-slate-900 text-sm">{item.patient_name}</span>
                            {isHighPriority && (
                              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wide flex items-center space-x-1">
                                <AlertTriangle className="w-3 h-3" />
                                <span>High Priority / Medical Flag</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-800 mt-2 font-medium bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                            {item.message}
                          </p>
                        </div>

                        <div>
                          {item.is_resolved ? (
                            <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center space-x-1.5 shadow-sm">
                              <Check className="w-4 h-4 text-emerald-600" />
                              <span>Ditangani ({item.resolved_by || 'Selesai'})</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => setResolvingId(resolvingId === item.id ? null : item.id)}
                              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-md shadow-red-600/20 transition flex items-center space-x-1.5"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{resolvingId === item.id ? 'Tutup Panel Balas' : 'Buka & Balas Pasien'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Riwayat Thread Percakapan Realtime */}
                      {Array.isArray(item.replies) && item.replies.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-200 space-y-2.5">
                          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                            Riwayat Diskusi Interaktif:
                          </span>
                          <div className="space-y-2 max-h-60 overflow-y-auto p-1">
                            {item.replies.map((rep: any, rIdx: number) => {
                              const isFromPatient = rep.sender_role === 'pasien';
                              return (
                                <div
                                  key={rep.id || rIdx}
                                  className={`p-3 rounded-xl text-xs ${
                                    isFromPatient
                                      ? 'bg-slate-100 text-slate-900 border border-slate-200'
                                      : 'bg-amber-50 text-amber-950 border border-amber-300 font-medium'
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="font-bold text-[11px] flex items-center space-x-1">
                                      {isFromPatient ? (
                                        <span className="text-slate-700">Pasien ({rep.sender_name})</span>
                                      ) : (
                                        <span className="text-amber-800">Tenaga Kefarmasian ({rep.sender_name})</span>
                                      )}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {new Date(rep.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>
                                  <p className="whitespace-pre-line">{rep.message}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Panel Balasan Apoteker (Bisa kirim balasan berkali-kali tanpa langsung menutup sesi) */}
                      {!item.is_resolved && (resolvingId === item.id || true) && (
                        <div className="mt-4 pt-4 border-t border-red-200/80 space-y-3">
                          <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                            Ketik Balasan / Instruksi Medis ke Layar Pasien:
                          </label>
                          <textarea
                            rows={2}
                            value={resolvingId === item.id ? replyText : ''}
                            onChange={(e) => {
                              setResolvingId(item.id);
                              setReplyText(e.target.value);
                            }}
                            placeholder="Ketik instruksi medis (cth: Hentikan obat segera, kompres air hangat, kami siapkan obat pengganti)..."
                            className="w-full p-3 bg-white border border-red-200 rounded-xl text-xs focus:ring-2 focus:ring-red-500 focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleSendInboxReply(item.id)}
                              disabled={!replyText.trim() || resolvingId !== item.id}
                              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 text-xs font-bold rounded-xl transition shadow-sm flex items-center space-x-1.5"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Kirim Balasan ke Pasien (Tetap Buka Percakapan)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCloseInboxSession(item.id)}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-sm flex items-center space-x-1.5"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Selesaikan Percakapan</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs">
                Tidak ada keluhan efek samping obat yang dialihkan ke kotak masuk farmasi.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

