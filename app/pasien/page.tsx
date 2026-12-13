'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ticket,
  QrCode,
  Pill,
  Bot,
  Send,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Calendar,
  Sparkles,
  Info,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
  PlusCircle,
  UserCheck,
  MessageSquare,
} from 'lucide-react';

export default function PasienDashboard() {
  const [user, setUser] = useState<any>(null);
  const [queues, setQueues] = useState<any[]>([]);
  const [myQueue, setMyQueue] = useState<any>(null);
  const [sandboxMeds, setSandboxMeds] = useState<any[]>([]);
  const [showQrModal, setShowQrModal] = useState(false);
  const [bookingModal, setBookingModal] = useState(false);
  const [selectedPoli, setSelectedPoli] = useState('Poli Penyakit Dalam');
  const [complaint, setComplaint] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // Chatbot State
  const [chatMessages, setChatMessages] = useState<any[]>([
    {
      id: 'init-msg',
      sender: 'ai',
      sender_name: 'AI Clinical Assistant',
      text: 'Halo! Saya AI Clinical Assistant Klinik Sehat Bersama. Saya siap menjawab aturan minum obat aktif di Sandbox resep Anda.',
      time: 'Baru saja',
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const userRef = useRef<any>(null);

  const fetchUserData = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        userRef.current = data.user;
        return data.user;
      }
    } catch {}
    return null;
  };

  const fetchChatHistory = async () => {
    try {
      const res = await fetch('/api/chat-history');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setChatMessages(data.messages);
        }
      }
    } catch {}
  };

  const fetchQueues = async (currentUser?: any) => {
    try {
      const targetUser = currentUser || userRef.current || user;
      const res = await fetch('/api/queues');
      if (res.ok) {
        const data = await res.json();
        const allQueues = data.queues || [];
        setQueues(allQueues);
        
        // STRICT FILTER: Hanya ambil tiket antrean aktif milik pasien yang sedang login!
        if (targetUser) {
          const active = allQueues.find((q: any) => {
            const isOwner =
              (q.patient_id && (q.patient_id === targetUser.userId || q.patient_id === targetUser.id)) ||
              (q.patient_name && targetUser.fullName && q.patient_name.toLowerCase().trim() === targetUser.fullName.toLowerCase().trim()) ||
              (q.username && targetUser.username && q.username.toLowerCase().trim() === targetUser.username.toLowerCase().trim());
            return isOwner && q.status !== 'SELESAI' && q.status !== 'BATAL';
          });
          setMyQueue(active || null);
        } else {
          setMyQueue(null);
        }
      }
    } catch {}
  };

  const fetchSandbox = async () => {
    try {
      const res = await fetch('/api/sandbox');
      if (res.ok) {
        const data = await res.json();
        setSandboxMeds(data.sandbox || []);
      }
    } catch {}
  };

  useEffect(() => {
    let intervalId: any;

    const init = async () => {
      const u = await fetchUserData();
      await fetchQueues(u);
      await fetchSandbox();
      await fetchChatHistory();

      intervalId = setInterval(() => {
        fetchQueues(userRef.current);
        fetchSandbox();
        fetchChatHistory();
      }, 3000);
    };

    init();

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages, aiLoading]);

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingLoading(true);
    try {
      const res = await fetch('/api/queues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          poli: selectedPoli,
          complaint,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMyQueue(data.queue);
        setBookingModal(false);
        setComplaint('');
        await fetchQueues(userRef.current || user);
      }
    } catch {
      alert('Gagal mengambil nomor antrean.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || aiLoading) return;

    const userText = inputMsg.trim();
    setInputMsg('');
    const timeNow = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    setChatMessages((prev) => [...prev, { sender: 'user', text: userText, time: timeNow }]);
    setAiLoading(true);

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
      });

      const data = await res.json();
      if (res.ok) {
        setChatMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: data.reply,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            isDanger: data.escalated,
          },
        ]);
      } else {
        setChatMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: data.error || 'Maaf, terjadi gangguan saat berkonsultasi dengan asisten AI.',
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Gagal terhubung ke layanan AI. Silakan coba sesaat lagi.',
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setAiLoading(false);
      fetchChatHistory();
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'MENUNGGU':
        return <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold">Menunggu Verifikasi Loket</span>;
      case 'HADIR':
        return <span className="px-2.5 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold animate-pulse">Siap Diperiksa Dokter</span>;
      case 'DIPERIKSA':
        return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-semibold">Sedang Diperiksa Dokter</span>;
      case 'APOTEK':
        return <span className="px-2.5 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-semibold">Menyiapkan Resep di Apotek</span>;
      case 'SELESAI':
        return <span className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded-full text-xs font-semibold">Pelayanan Selesai</span>;
      default:
        return <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-semibold">{status}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-teal-800 to-emerald-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 transform skew-x-12 pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center space-x-2 text-emerald-300 text-xs font-semibold tracking-wider uppercase mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Portal Pasien Terintegrasi</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Selamat Datang, {user?.fullName || 'Pasien'}
              </h1>
              <p className="text-slate-200 text-xs sm:text-sm mt-1 max-w-xl">
                Pantau antrean berobat secara real-time, akses resep obat aktif di Sandbox pribadi, serta konsultasikan aturan pakai dengan AI Clinical Assistant.
              </p>
            </div>

            {!myQueue && (
              <button
                onClick={() => setBookingModal(true)}
                className="px-5 py-3 bg-white text-emerald-800 hover:bg-emerald-50 rounded-2xl font-bold text-sm shadow-lg flex items-center justify-center space-x-2 transition flex-shrink-0"
              >
                <PlusCircle className="w-5 h-5 text-emerald-600" />
                <span>Daftar Antrean Hari Ini</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid 2 Kolom: Kiri (Antrean & Sandbox), Kanan (AI Clinical Assistant) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Kolom Kiri: 7 Kolom */}
          <div className="lg:col-span-7 space-y-8">
            {/* Kartu Antrean Aktif */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Ticket className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">Status Antrean Saya</h2>
                    <p className="text-xs text-slate-500">Pembaruan otomatis secara real-time</p>
                  </div>
                </div>

                {myQueue && (
                  <button
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-semibold transition"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Lihat QR Barcode</span>
                  </button>
                )}
              </div>

              {myQueue ? (
                <div className="bg-gradient-to-br from-slate-50 to-purple-50/30 rounded-2xl p-6 border border-purple-100/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Nomor Antrean Anda</span>
                      <div className="text-4xl font-extrabold text-purple-700 tracking-tight mt-1 font-mono">
                        {myQueue.ticket_number}
                      </div>
                      <p className="text-xs font-medium text-slate-700 mt-1">{myQueue.poli}</p>
                    </div>

                    <div className="sm:text-right">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">Status Saat Ini</span>
                      {getStatusBadge(myQueue.status)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200/60 text-xs">
                    <div>
                      <span className="text-slate-500">Dokter Pemeriksa:</span>
                      <p className="font-semibold text-slate-800">{myQueue.doctor_name || 'dr. Hendra Pratama, Sp.PD'}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Keluhan Awal:</span>
                      <p className="font-semibold text-slate-800 line-clamp-1">{myQueue.complaint || '-'}</p>
                    </div>
                  </div>

                  {myQueue.status === 'MENUNGGU' && (
                    <div className="mt-4 p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-start space-x-2">
                      <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <span>
                        Tunjukkan QR Code/Barcode kepada petugas Admin di loket fisik klinik untuk konfirmasi kehadiran Anda.
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200">
                  <Ticket className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">Anda belum memiliki antrean aktif hari ini.</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Silakan klik tombol di bawah untuk mengambil nomor antrean berobat secara online.
                  </p>
                  <button
                    onClick={() => setBookingModal(true)}
                    className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition"
                  >
                    Daftar Antrean Sekarang
                  </button>
                </div>
              )}
            </div>

            {/* Sandbox / Riwayat Obat Aktif Pasien */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Pill className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">Sandbox Riwayat Obat Aktif</h2>
                    <p className="text-xs text-slate-500">Diverifikasi & diterbitkan langsung oleh Farmasi Apoteker</p>
                  </div>
                </div>

                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200">
                  {sandboxMeds.filter((m) => m.is_active).length} Obat Aktif
                </span>
              </div>

              {sandboxMeds.length > 0 ? (
                <div className="space-y-4">
                  {sandboxMeds.map((med) => (
                    <div
                      key={med.id}
                      className="p-4 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-white hover:bg-emerald-50/20 transition group"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="font-bold text-slate-900 text-sm">{med.medicine_name}</h3>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-mono">
                              {med.dosage}
                            </span>
                          </div>
                          <div className="flex items-center space-x-3 mt-2 text-xs text-slate-600">
                            <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {med.frequency}
                            </span>
                            <span className="font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {med.timing}
                            </span>
                          </div>
                        </div>

                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                          Aktif Dikonsumsi
                        </span>
                      </div>

                      {med.rules && (
                        <p className="mt-3 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          <strong className="text-slate-800">Aturan:</strong> {med.rules}
                        </p>
                      )}

                      {med.pharmacist_notes && (
                        <div className="mt-2 text-[11px] text-amber-800 bg-amber-50/80 p-2 rounded-lg border border-amber-200 flex items-start space-x-1.5">
                          <Info className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                          <span><strong>Catatan Apoteker:</strong> {med.pharmacist_notes}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Belum ada resep obat aktif di Sandbox Anda.
                </div>
              )}
            </div>
          </div>

          {/* Kolom Kanan: 5 Kolom (AI Clinical Assistant) */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 flex flex-col h-[680px] sticky top-24">
              {/* Chat Header */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 rounded-t-3xl">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-1.5">
                      <h2 className="font-bold text-slate-900 text-sm">AI Clinical Assistant</h2>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    </div>
                    <p className="text-[11px] text-slate-500">Terisolasi pada data Sandbox pribadi Anda</p>
                  </div>
                </div>
              </div>

              {/* Chat Messages */}
              <div ref={chatContainerRef} className="flex-1 p-4 overflow-y-auto space-y-3.5">
                {chatMessages.map((msg, idx) => {
                  if (msg.sender === 'system') {
                    return (
                      <div key={msg.id || idx} className="flex justify-center my-2">
                        <span className="px-3 py-1 bg-slate-100 text-slate-600 text-[11px] rounded-full border border-slate-200 font-medium flex items-center space-x-1.5 shadow-sm text-center">
                          <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{msg.text}</span>
                        </span>
                      </div>
                    );
                  }

                  const isUser = msg.sender === 'user';
                  const isApoteker = msg.sender === 'apoteker';
                  const isAdmin = msg.sender === 'admin';
                  const isAi = msg.sender === 'ai';

                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                          isUser
                            ? 'bg-emerald-600 text-white rounded-br-none'
                            : isApoteker
                            ? 'bg-amber-50/90 text-amber-950 border border-amber-300 rounded-bl-none ring-1 ring-amber-500/10'
                            : isAdmin
                            ? 'bg-blue-50/90 text-blue-950 border border-blue-300 rounded-bl-none ring-1 ring-blue-500/10'
                            : msg.isDanger
                            ? 'bg-red-50 text-red-900 border border-red-200 rounded-bl-none'
                            : 'bg-slate-100 text-slate-800 rounded-bl-none'
                        }`}
                      >
                        {/* Header Badge untuk Apoteker */}
                        {isApoteker && (
                          <div className="flex items-center space-x-1.5 font-bold text-amber-900 text-[11px] mb-1.5 pb-1 border-b border-amber-200">
                            <Pill className="w-3.5 h-3.5 text-amber-600" />
                            <span>{msg.sender_name || 'Apoteker'} (Tenaga Kefarmasian)</span>
                          </div>
                        )}

                        {/* Header Badge untuk Admin */}
                        {isAdmin && (
                          <div className="flex items-center space-x-1.5 font-bold text-blue-900 text-[11px] mb-1.5 pb-1 border-b border-blue-200">
                            <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                            <span>{msg.sender_name || 'Admin'} (Admin Loket & Operasional)</span>
                          </div>
                        )}

                        {/* Header Badge untuk AI Warning */}
                        {isAi && msg.isDanger && (
                          <div className="flex items-center space-x-1.5 font-bold text-red-700 mb-1 border-b border-red-200 pb-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Eskalasi Medis Prioritas Tinggi Dipicu</span>
                          </div>
                        )}

                        {/* Header Badge untuk AI Biasa */}
                        {isAi && !msg.isDanger && (
                          <div className="flex items-center space-x-1.5 font-bold text-slate-700 text-[10px] mb-1 pb-1 border-b border-slate-200/60">
                            <Sparkles className="w-3 h-3 text-emerald-600" />
                            <span>AI Clinical Assistant</span>
                          </div>
                        )}

                        <div className="whitespace-pre-line">{msg.text}</div>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1">
                        {msg.time || new Date(msg.created_at || Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })}

                {aiLoading && (
                  <div className="flex items-center space-x-2 text-slate-400 text-xs p-2">
                    <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                    <span>Menganalisis Sandbox obat...</span>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="p-3 border-t border-slate-200 bg-slate-50/50 rounded-b-3xl">
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={inputMsg}
                    onChange={(e) => setInputMsg(e.target.value)}
                    placeholder="Tanya aturan obat (cth: bolehkah minum sebelum makan?)"
                    className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                  />
                  <button
                    type="submit"
                    disabled={!inputMsg.trim() || aiLoading}
                    className="p-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white rounded-xl transition shadow-md shadow-emerald-800/25"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-2 text-center">
                  Keluhan efek samping obat akan otomatis dialihkan ke Shared Inbox Apoteker (Medical Flag).
                </p>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Modal QR Code / Barcode Check-in */}
      {showQrModal && myQueue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 text-lg">Barcode Kedatangan Pasien</h3>
            <p className="text-xs text-slate-500 mt-1">
              Tunjukkan barcode ini kepada petugas loket Admin saat tiba di Klinik Sehat Bersama.
            </p>

            <div className="my-6 p-4 bg-white border-2 border-dashed border-purple-200 rounded-2xl flex flex-col items-center justify-center shadow-inner">
              <QRCodeSVG value={myQueue.barcode_token} size={190} level="H" includeMargin={true} />
              <div className="mt-3 font-mono text-sm font-bold tracking-wider text-slate-800 bg-slate-100 px-3 py-1 rounded-lg">
                {myQueue.barcode_token}
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-purple-50 p-3 rounded-xl border border-purple-100 mb-6">
              <strong>Nomor Tiket:</strong> {myQueue.ticket_number} • {myQueue.poli}
            </div>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold transition"
            >
              Tutup Barcode
            </button>
          </div>
        </div>
      )}

      {/* Modal Booking Antrean */}
      {bookingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 text-lg">Ambil Nomor Antrean Baru</h3>
            <p className="text-xs text-slate-500 mt-1">Pilih poli tujuan dan sampaikan keluhan singkat Anda.</p>

            <form onSubmit={handleBooking} className="mt-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Poli Tujuan</label>
                <select
                  value={selectedPoli}
                  onChange={(e) => setSelectedPoli(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="Poli Penyakit Dalam">Poli Penyakit Dalam (dr. Hendra Pratama, Sp.PD)</option>
                  <option value="Poli Umum">Poli Umum</option>
                  <option value="Poli Gigi">Poli Gigi & Mulut</option>
                  <option value="Poli Anak">Poli Anak</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keluhan Singkat</label>
                <textarea
                  rows={3}
                  required
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="Contoh: Demam 2 hari, batuk kering, dan sakit tenggorokan"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setBookingModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-md shadow-emerald-600/20 transition flex items-center space-x-1.5"
                >
                  {bookingLoading ? 'Mendaftarkan...' : 'Konfirmasi Tiket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

