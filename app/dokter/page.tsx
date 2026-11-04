'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import {
  Stethoscope,
  Mic,
  Square,
  FileText,
  UserCheck,
  Send,
  Sparkles,
  History,
  AlertCircle,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  AudioWaveform,
} from 'lucide-react';

export default function DokterDashboard() {
  const [user, setUser] = useState<any>(null);
  const [queues, setQueues] = useState<any[]>([]);
  const [activePatient, setActivePatient] = useState<any>(null);

  // Form Resep State
  const [items, setItems] = useState<Array<{ medicine_name: string; qty: number; frequency: string; timing: string; notes?: string }>>([
    { medicine_name: 'Paracetamol 500mg', qty: 10, frequency: '3x1', timing: 'Sesudah Makan', notes: 'Bila demam' },
  ]);
  const [doctorNotes, setDoctorNotes] = useState('');
  const [sendingPrescription, setSendingPrescription] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Voice Note Recorder & NVIDIA STT State
  const [isRecording, setIsRecording] = useState(false);
  const [sttLoading, setSttLoading] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const liveTranscriptRef = useRef<string>('');

  const fetchUserData = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch {}
  };

  const fetchQueues = async () => {
    try {
      const res = await fetch('/api/queues');
      if (res.ok) {
        const data = await res.json();
        setQueues(data.queues || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchUserData();
    fetchQueues();

    const interval = setInterval(fetchQueues, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleStartExam = async (patientQueue: any) => {
    try {
      await fetch('/api/queues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: patientQueue.id,
          status: 'DIPERIKSA',
        }),
      });
      setActivePatient(patientQueue);
      fetchQueues();
    } catch {}
  };

  // Voice Note Recording Handlers dengan Live Speech-to-Text & Multimodal STT
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';
      setTranscript('');

      // 1. Inisialisasi Native Browser Speech Recognition jika didukung (Chrome/Edge)
      if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
        try {
          const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          const rec = new SpeechRec();
          rec.lang = 'id-ID';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event: any) => {
            let fullText = '';
            for (let i = 0; i < event.results.length; i++) {
              fullText += event.results[i][0].transcript + ' ';
            }
            if (fullText.trim()) {
              liveTranscriptRef.current = fullText.trim();
              setTranscript(fullText.trim());
            }
          };
          rec.start();
          recognitionRef.current = rec;
        } catch (e) {
          console.warn('SpeechRecognition initialization error:', e);
        }
      }

      // 2. Inisialisasi MediaRecorder untuk merekam suara asli dokter
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setRecordedAudioBlob(audioBlob);
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        // Kirim audio dan transkrip langsung ke API Speech-to-Text
        await processStt(audioBlob, liveTranscriptRef.current);

        // Hentikan semua audio tracks
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      alert('Tidak dapat mengakses mikrofon. Pastikan izin mikrofon telah diberikan di browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }
  };

  const processStt = async (blob: Blob, clientSpeechText?: string) => {
    setSttLoading(true);
    try {
      const formData = new FormData();
      formData.append('audio', blob, 'doctor_voice_note.webm');
      if (clientSpeechText && clientSpeechText.trim()) {
        formData.append('clientTranscript', clientSpeechText.trim());
      }

      const res = await fetch('/api/speech-to-text', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        if (data.transcript) {
          setTranscript(data.transcript);
        }
        if (data.items && data.items.length > 0) {
          setItems(data.items);
        }
        if (data.suggestedNotes) {
          setDoctorNotes(data.suggestedNotes);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSttLoading(false);
    }
  };

  // Manual Items Handlers
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      { medicine_name: 'Amoxicillin 500mg', qty: 10, frequency: '3x1', timing: 'Sesudah Makan', notes: 'Habiskan' },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient) {
      alert('Pilih dan panggil pasien terlebih dahulu.');
      return;
    }

    if (items.length === 0) {
      alert('Tambahkan minimal 1 obat pada e-resep.');
      return;
    }

    setSendingPrescription(true);
    setSuccessMsg('');

    try {
      const res = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queueId: activePatient.id,
          patientId: activePatient.patient_id,
          patientName: activePatient.patient_name,
          items,
          doctorNotes,
          rawTranscript: transcript,
          audioUrl: audioUrl || null,
        }),
      });

      if (res.ok) {
        setSuccessMsg(`e-Resep untuk ${activePatient.patient_name} berhasil dikirim ke Farmasi!`);
        setActivePatient(null);
        setItems([{ medicine_name: 'Paracetamol 500mg', qty: 10, frequency: '3x1', timing: 'Sesudah Makan', notes: 'Bila demam' }]);
        setDoctorNotes('');
        setTranscript('');
        setAudioUrl(null);
        fetchQueues();
      }
    } catch {
      alert('Gagal mengirim resep ke apotek.');
    } finally {
      setSendingPrescription(false);
    }
  };

  const waitingPatients = queues.filter((q) => q.status === 'HADIR' || q.status === 'DIPERIKSA');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <Stethoscope className="w-4 h-4" />
              <span>Ruang Pemeriksaan Medis (Poli Penyakit Dalam)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {user?.fullName || 'dr. Hendra Pratama, Sp.PD'}
            </h1>
            <p className="text-slate-200 text-xs sm:text-sm mt-1">
              Pemeriksaan pasien terintegrasi dengan perekaman Voice Note berbasis NVIDIA Speech-to-Text.
            </p>
          </div>

          {activePatient && (
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/20 text-xs">
              <span className="text-emerald-200 block">Pasien Sedang Diperiksa:</span>
              <strong className="text-white text-sm font-semibold">{activePatient.patient_name}</strong>
              <span className="text-emerald-300 font-mono ml-2">({activePatient.ticket_number})</span>
            </div>
          )}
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

        {/* 2 Kolom: Kiri (Antrean Pasien Hadir), Kanan (Form e-Resep & Voice Note STT) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Kolom Kiri: 4 Kolom */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">Antrean Masuk</h2>
                    <p className="text-xs text-slate-500">Pasien yang telah hadir di loket</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold font-mono">
                  {waitingPatients.length}
                </span>
              </div>

              {waitingPatients.length > 0 ? (
                <div className="space-y-3">
                  {waitingPatients.map((p) => {
                    const isSelected = activePatient?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`p-4 rounded-2xl border transition ${
                          isSelected
                            ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                              {p.ticket_number}
                            </span>
                            <h3 className="font-bold text-slate-900 text-sm mt-1.5">{p.patient_name}</h3>
                            <p className="text-xs text-slate-500 mt-1">
                              <strong>Keluhan:</strong> {p.complaint || 'Tidak ada keluhan tertulis'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[11px] text-slate-400">
                            Status: <strong className="text-slate-700">{p.status}</strong>
                          </span>

                          <button
                            onClick={() => handleStartExam(p)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                              isSelected
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800'
                            }`}
                          >
                            {isSelected ? 'Sedang Diperiksa' : 'Panggil Pasien'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-10 text-slate-400 text-xs">
                  Belum ada pasien berstatus HADIR di ruang tunggu.
                </div>
              )}
            </div>
          </div>

          {/* Kolom Kanan: 8 Kolom (Form e-Resep & Voice Note AI STT) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 mb-6 gap-2">
                <div>
                  <h2 className="font-bold text-slate-900 text-lg">Penerbitan e-Resep Digital</h2>
                  <p className="text-xs text-slate-500">
                    Gunakan Voice Note AI (NVIDIA Speech-to-Text) atau ketik manual.
                  </p>
                </div>

                {activePatient ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                    Pasien: {activePatient.patient_name} ({activePatient.ticket_number})
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
                    Pilih pasien di daftar antrean sebelah kiri
                  </span>
                )}
              </div>

              {/* FITUR KHUSUS: VOICE NOTE RECORDER (NVIDIA SPEECH-TO-TEXT) */}
              <div className="mb-8 p-5 bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl shadow-md border border-slate-700">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Sparkles className="w-4 h-4" />
                      <span>Voice Note Recorder Medis (NVIDIA STT API)</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Bicara untuk mendiktekan resep. AI Whisper otomatis mengonversinya menjadi draf terstruktur.
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    {isRecording ? (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold flex items-center space-x-2 animate-pulse transition shadow-lg shadow-red-600/30"
                      >
                        <Square className="w-4 h-4" />
                        <span>Selesai Merekam</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-900 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-lg shadow-emerald-500/20"
                      >
                        <Mic className="w-4 h-4" />
                        <span>Mulai Rekam Suara Resep</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Processing Indicator */}
                {sttLoading && (
                  <div className="mt-4 pt-4 border-t border-slate-700 flex items-center space-x-2 text-xs text-emerald-300">
                    <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    <span>Mentranskripsikan suara resep via NVIDIA Whisper Large v3...</span>
                  </div>
                )}

                {/* Hasil Transkripsi Suara */}
                {transcript && (
                  <div className="mt-4 pt-4 border-t border-slate-700">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                      Hasil Transkripsi Suara:
                    </span>
                    <p className="text-xs font-mono bg-slate-800/90 p-3 rounded-xl text-emerald-200 border border-slate-700/80">
                      &quot;{transcript}&quot;
                    </p>
                  </div>
                )}

                {/* Audio Playback Preview */}
                {audioUrl && (
                  <div className="mt-3">
                    <audio src={audioUrl} controls className="w-full h-8 rounded-lg" />
                  </div>
                )}
              </div>

              {/* Form Input Obat Terstruktur */}
              <form onSubmit={handleSubmitPrescription} className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Daftar Obat e-Resep
                    </label>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="inline-flex items-center space-x-1 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Obat</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {items.map((item, index) => (
                      <div
                        key={index}
                        className="p-4 bg-slate-50 border border-slate-200 rounded-2xl grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                      >
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Nama & Dosis Obat</label>
                          <input
                            type="text"
                            required
                            value={item.medicine_name}
                            onChange={(e) => handleItemChange(index, 'medicine_name', e.target.value)}
                            placeholder="Cth: Paracetamol 500mg"
                            className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Jumlah</label>
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={(e) => handleItemChange(index, 'qty', parseInt(e.target.value) || 1)}
                            className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Frekuensi</label>
                          <input
                            type="text"
                            value={item.frequency}
                            onChange={(e) => handleItemChange(index, 'frequency', e.target.value)}
                            placeholder="3x1"
                            className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Aturan Pakai</label>
                          <select
                            value={item.timing}
                            onChange={(e) => handleItemChange(index, 'timing', e.target.value)}
                            className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          >
                            <option value="Sesudah Makan">Sesudah Makan</option>
                            <option value="Sebelum Makan">Sebelum Makan</option>
                            <option value="Malam Sebelum Tidur">Malam Sebelum Tidur</option>
                            <option value="Bila Demam / Perlu">Bila Demam / Perlu</option>
                          </select>
                        </div>

                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(index)}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Catatan Dokter */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    Catatan Klinis / Anjuran Dokter
                  </label>
                  <textarea
                    rows={2}
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    placeholder="Instruksi tambahan bagi apoteker atau petunjuk khusus untuk pasien..."
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Submit Action */}
                <div className="pt-2 flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={sendingPrescription || !activePatient}
                    className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 disabled:opacity-50 text-white font-extrabold rounded-2xl text-xs shadow-lg shadow-emerald-800/25 transition flex items-center space-x-2"
                  >
                    {sendingPrescription ? (
                      <span>Mengirim ke Farmasi...</span>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Kirim e-Resep ke Dashboard Apoteker</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

