'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import jsQR from 'jsqr';
import {
  ScanLine,
  Users,
  CheckCircle,
  Clock,
  Inbox,
  Calendar,
  Pill,
  Search,
  Check,
  AlertCircle,
  RefreshCw,
  Camera,
  CameraOff,
  Keyboard,
  Upload,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Volume2,
} from 'lucide-react';

export default function AdminDashboard() {
  const [user, setUser] = useState<any>(null);
  const [queues, setQueues] = useState<any[]>([]);
  const [inboxItems, setInboxItems] = useState<any[]>([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanError, setScanError] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [activeTab, setActiveTab] = useState<'antrean' | 'inbox' | 'master'>('antrean');

  // Live Camera Scanner State
  const [scanMethod, setScanMethod] = useState<'camera' | 'manual'>('camera');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);

  // Native HTML5 Camera References
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isScanningRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const fetchInbox = async () => {
    try {
      const res = await fetch('/api/shared-inbox?role=admin');
      if (res.ok) {
        const data = await res.json();
        setInboxItems(data.inbox || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchUserData();
    fetchQueues();
    fetchInbox();

    const interval = setInterval(() => {
      fetchQueues();
      fetchInbox();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Audio synthesizer beep for successful scan
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      osc.frequency.exponentialRampToValueAtTime(1320, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch {}
  };

  // Shared function to process scanned or typed barcode token
  const handleProcessBarcode = async (token: string) => {
    if (!token || !token.trim()) return;

    setScanError('');
    setScanResult(null);

    try {
      const res = await fetch('/api/queues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barcode_token: token.trim(),
          status: 'HADIR',
        }),
      });

      const data = await res.json();
      if (res.ok) {
        playBeep();
        setScanResult(data.queue);
        setBarcodeInput('');
        fetchQueues();
      } else {
        setScanError(data.error || 'Barcode tidak valid atau tidak terdaftar.');
      }
    } catch {
      setScanError('Gagal memverifikasi barcode.');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleProcessBarcode(barcodeInput);
  };

  // Camera Control Functions (Native HTML5 Media Stream)
  const startCamera = async () => {
    setCameraLoading(true);
    setScanError('');
    setScanResult(null);

    try {
      // Dapatkan stream kamera (rear/environment atau webcam default)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsCameraActive(true);
      isScanningRef.current = true;
      animFrameRef.current = requestAnimationFrame(scanVideoFrame);
    } catch (err: any) {
      console.error('Camera access error:', err);
      setScanError('Tidak dapat mengakses kamera. Pastikan izin kamera telah disetujui di browser Anda.');
      setIsCameraActive(false);
    } finally {
      setCameraLoading(false);
    }
  };

  const stopCamera = () => {
    isScanningRef.current = false;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Frame processing loop for scanning barcodes/QR codes from live video
  const scanVideoFrame = async () => {
    if (!isScanningRef.current || !videoRef.current) return;
    const video = videoRef.current;

    if (video.readyState >= 2 && video.videoWidth > 0) {
      let detectedText = '';

      // 1. Coba gunakan browser native BarcodeDetector API jika didukung
      if ('BarcodeDetector' in window) {
        try {
          const detector = new (window as any).BarcodeDetector({
            formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'upc_a'],
          });
          const barcodes = await detector.detect(video);
          if (barcodes.length > 0 && barcodes[0].rawValue) {
            detectedText = barcodes[0].rawValue;
          }
        } catch (e) {}
      }

      // 2. Jika belum terdeteksi, gunakan jsQR via hidden canvas
      if (!detectedText) {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (qr && qr.data) {
            detectedText = qr.data;
          }
        }
      }

      // Jika terdeteksi barcode valid
      if (detectedText) {
        isScanningRef.current = false;
        await handleProcessBarcode(detectedText);

        // Beri jeda 2.5 detik sebelum melanjutkan pemindaian berikutnya
        setTimeout(() => {
          if (streamRef.current && streamRef.current.active) {
            isScanningRef.current = true;
            animFrameRef.current = requestAnimationFrame(scanVideoFrame);
          }
        }, 2500);
        return;
      }
    }

    animFrameRef.current = requestAnimationFrame(scanVideoFrame);
  };

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Scan from uploaded image file
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanError('');
    setScanResult(null);

    try {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error();
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = jsQR(imgData.data, imgData.width, imgData.height);

      if (qr && qr.data) {
        await handleProcessBarcode(qr.data);
      } else {
        setScanError('Tidak ditemukan barcode atau QR Code yang valid pada gambar.');
      }
    } catch {
      setScanError('Gagal memproses file gambar barcode.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleManualCheckIn = async (queueId: string) => {
    try {
      const res = await fetch('/api/queues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: queueId,
          status: 'HADIR',
        }),
      });
      if (res.ok) {
        playBeep();
        fetchQueues();
      }
    } catch {}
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
          notes: replyText.trim() || 'Pertanyaan/kendala telah diselesaikan oleh Petugas Loket.',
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

  const waitingCount = queues.filter((q) => q.status === 'MENUNGGU').length;
  const readyCount = queues.filter((q) => q.status === 'HADIR').length;
  const inExamCount = queues.filter((q) => q.status === 'DIPERIKSA').length;
  const completedCount = queues.filter((q) => q.status === 'SELESAI').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} />

      {/* Hidden Canvas element for video frame extraction */}
      <canvas ref={canvasRef} className="hidden" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Top Header Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Dashboard Admin Loket & Operasional
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Penerimaan kedatangan pasien, scanner barcode live kamera, dan penanganan pertanyaan non-medis.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center space-x-1.5 p-1 bg-slate-200/80 rounded-2xl">
            <button
              onClick={() => setActiveTab('antrean')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'antrean' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monitor Antrean ({queues.length})
            </button>
            <button
              onClick={() => setActiveTab('inbox')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 ${
                activeTab === 'inbox' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Shared Inbox</span>
              {inboxItems.filter((i) => !i.is_resolved).length > 0 && (
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {inboxItems.filter((i) => !i.is_resolved).length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('master')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'master' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Master Data
            </button>
          </div>
        </div>

        {/* Counter Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Menunggu Check-in</span>
            <div className="text-3xl font-extrabold text-amber-600 mt-1 font-mono">{waitingCount}</div>
            <p className="text-[11px] text-slate-400 mt-1">Belum hadir di loket</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Hadir / Siap Periksa</span>
            <div className="text-3xl font-extrabold text-blue-600 mt-1 font-mono">{readyCount}</div>
            <p className="text-[11px] text-slate-400 mt-1">Menunggu panggilan dokter</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sedang Diperiksa</span>
            <div className="text-3xl font-extrabold text-emerald-600 mt-1 font-mono">{inExamCount}</div>
            <p className="text-[11px] text-slate-400 mt-1">Di ruang dokter</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pelayanan Selesai</span>
            <div className="text-3xl font-extrabold text-slate-700 mt-1 font-mono">{completedCount}</div>
            <p className="text-[11px] text-slate-400 mt-1">Telah menerima obat</p>
          </div>
        </div>

        {/* TAB 1: MONITOR ANTREAN & SCANNER LOKET */}
        {activeTab === 'antrean' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* SCANNER LOKET CARD: 5 KOLOM (LIVE KAMERA & MANUAL) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                      <ScanLine className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900 text-base">Barcode Scanner Loket</h2>
                      <p className="text-xs text-slate-500">Pemindaian QR/Barcode kedatangan pasien</p>
                    </div>
                  </div>
                </div>

                {/* Scan Method Switcher Tabs */}
                <div className="flex items-center p-1 bg-slate-100 rounded-xl mb-4 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setScanMethod('camera');
                      setScanError('');
                    }}
                    className={`flex-1 py-1.5 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition ${
                      scanMethod === 'camera'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Live Kamera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScanMethod('manual');
                      stopCamera();
                      setScanError('');
                    }}
                    className={`flex-1 py-1.5 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition ${
                      scanMethod === 'manual'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>Input / USB Gun</span>
                  </button>
                </div>

                {/* METODE 1: LIVE KAMERA SCANNER NATIVE HTML5 */}
                {scanMethod === 'camera' && (
                  <div className="space-y-4">
                    {/* Viewfinder Container */}
                    <div className="relative overflow-hidden rounded-2xl bg-slate-900 aspect-square max-h-[300px] flex items-center justify-center border-2 border-slate-800 shadow-inner">
                      {/* Native HTML5 Video Element */}
                      <video
                        ref={videoRef}
                        playsInline
                        autoPlay
                        muted
                        className={`w-full h-full object-cover rounded-2xl ${isCameraActive ? 'block' : 'hidden'}`}
                      />

                      {/* Animated Laser Scanning Line when Camera is active */}
                      {isCameraActive && (
                        <div className="animate-scanline pointer-events-none z-20" />
                      )}

                      {/* Viewfinder Overlay with target box when Camera is active */}
                      {isCameraActive && (
                        <div className="absolute inset-8 border-2 border-dashed border-emerald-400/60 rounded-xl pointer-events-none z-10 flex items-center justify-center">
                          <span className="text-[10px] text-emerald-300 font-semibold bg-slate-950/70 px-2.5 py-1 rounded-lg backdrop-blur-sm shadow">
                            Arahkan Barcode ke Dalam Kotak
                          </span>
                        </div>
                      )}

                      {/* Placeholder when Camera is inactive */}
                      {!isCameraActive && (
                        <div className="text-center p-6 space-y-3 z-10">
                          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-blue-400">
                            <ScanLine className="w-8 h-8 animate-pulse" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-white">Kamera Scanner Belum Aktif</p>
                            <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
                              Klik tombol di bawah untuk menyalakan kamera webcam/smartphone dan memindai barcode pasien secara otomatis.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Camera Control Buttons */}
                    <div className="flex items-center space-x-2">
                      {!isCameraActive ? (
                        <button
                          type="button"
                          onClick={startCamera}
                          disabled={cameraLoading}
                          className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/20 flex items-center justify-center space-x-2 transition disabled:opacity-50"
                        >
                          <Camera className="w-4 h-4" />
                          <span>{cameraLoading ? 'Menghubungkan Kamera...' : 'Nyalakan Kamera Scanner'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-red-600/20 flex items-center justify-center space-x-2 transition"
                        >
                          <CameraOff className="w-4 h-4" />
                          <span>Matikan Kamera</span>
                        </button>
                      )}

                      {/* Upload Image QR Button */}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Scan dari file gambar atau screenshot barcode"
                        className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition border border-slate-200 flex items-center space-x-1"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* METODE 2: INPUT MANUAL / USB GUN SCANNER */}
                {scanMethod === 'manual' && (
                  <form onSubmit={handleManualSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Input / Scan Token Barcode
                      </label>
                      <input
                        type="text"
                        autoFocus
                        value={barcodeInput}
                        onChange={(e) => setBarcodeInput(e.target.value)}
                        placeholder="Contoh: KK-A007-88219"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                      />
                      <p className="text-[11px] text-slate-400 mt-1.5">
                        Kompatibel dengan USB barcode scanner fisik atau pengetikan langsung.
                      </p>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold rounded-xl text-xs shadow-md shadow-blue-600/20 transition flex items-center justify-center space-x-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>Konfirmasi Pasien Hadir</span>
                    </button>
                  </form>
                )}

                {/* Scan Result Feedback Card */}
                {scanResult && (
                  <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl animate-in fade-in space-y-1">
                    <div className="flex items-center space-x-2 text-emerald-800 font-bold text-xs">
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Verifikasi Berhasil! (Status: HADIR)</span>
                    </div>
                    <p className="text-xs text-emerald-950">
                      Pasien <strong>{scanResult.patient_name}</strong> (Tiket: <span className="font-mono font-bold text-purple-700">{scanResult.ticket_number}</span>) berhasil diverifikasi dan siap dipanggil dokter.
                    </p>
                    <div className="text-[11px] text-emerald-700 font-mono mt-1">
                      Token: {scanResult.barcode_token} • {scanResult.poli}
                    </div>
                  </div>
                )}

                {scanError && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                    <span>{scanError}</span>
                  </div>
                )}
              </div>
            </div>

            {/* QUEUE BOARD TABLE: 7 KOLOM */}
            <div className="lg:col-span-7">
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900 text-base">Daftar Antrean Hari Ini</h2>
                      <p className="text-xs text-slate-500">Live sinkronisasi dengan ruang dokter & farmasi</p>
                    </div>
                  </div>
                  <button
                    onClick={fetchQueues}
                    className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition"
                    title="Refresh Antrean"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3">Tiket</th>
                        <th className="py-3 px-3">Nama Pasien</th>
                        <th className="py-3 px-3">Poli / Dokter</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Aksi Loket</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {queues.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-3 font-mono font-bold text-purple-700">
                            {item.ticket_number}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-800">{item.patient_name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{item.barcode_token}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-700">{item.poli}</div>
                            <div className="text-[11px] text-slate-400">{item.doctor_name || '-'}</div>
                          </td>
                          <td className="py-3 px-3">
                            {item.status === 'MENUNGGU' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                                Menunggu Check-in
                              </span>
                            )}
                            {item.status === 'HADIR' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-semibold">
                                Hadir (Antre Periksa)
                              </span>
                            )}
                            {item.status === 'DIPERIKSA' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                                Di Ruang Dokter
                              </span>
                            )}
                            {item.status === 'APOTEK' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-semibold">
                                Antre Apotek
                              </span>
                            )}
                            {item.status === 'SELESAI' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                Selesai
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {item.status === 'MENUNGGU' && (
                              <button
                                onClick={() => handleManualCheckIn(item.id)}
                                className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition"
                              >
                                Set Hadir
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SHARED INBOX NON-MEDIS */}
        {activeTab === 'inbox' && (
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-center space-x-2.5 pb-4 border-b border-slate-100 mb-6">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Inbox className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">Shared Inbox Non-Medis Pasien</h2>
                <p className="text-xs text-slate-500">Pertanyaan umum seputar jadwal, fasilitas, dan operasional klinik</p>
              </div>
            </div>

            {inboxItems.length > 0 ? (
              <div className="space-y-4">
                {inboxItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-5 rounded-2xl border transition ${
                      item.is_resolved ? 'bg-slate-50/60 border-slate-200' : 'bg-white border-blue-200 shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900 text-sm">{item.patient_name}</span>
                          {item.priority === 'HIGH_PRIORITY' ? (
                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-300 text-[10px] font-bold flex items-center space-x-1 animate-pulse">
                              <AlertCircle className="w-3 h-3 text-red-600" />
                              <span>MEDICAL FLAG (HIGH PRIORITY)</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                              {item.category}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 mt-2 font-medium bg-slate-50 p-3 rounded-xl border border-slate-100">
                          {item.message}
                        </p>
                      </div>

                      <div>
                        {item.is_resolved ? (
                          <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center space-x-1.5 shadow-sm">
                            <Check className="w-4 h-4 text-emerald-600" />
                            <span>Terselesaikan ({item.resolved_by || 'Selesai'})</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => setResolvingId(resolvingId === item.id ? null : item.id)}
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                          >
                            {resolvingId === item.id ? 'Tutup Panel Balas' : 'Buka & Balas'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Riwayat Thread Percakapan */}
                    {Array.isArray(item.replies) && item.replies.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                          Riwayat Diskusi:
                        </span>
                        <div className="space-y-2 max-h-52 overflow-y-auto p-1">
                          {item.replies.map((rep: any, rIdx: number) => {
                            const isPatient = rep.sender_role === 'pasien';
                            return (
                              <div
                                key={rep.id || rIdx}
                                className={`p-2.5 rounded-xl text-xs ${
                                  isPatient
                                    ? 'bg-slate-100 text-slate-900 border border-slate-200'
                                    : 'bg-blue-50 text-blue-950 border border-blue-200 font-medium'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-bold text-[11px]">
                                    {isPatient ? `Pasien (${rep.sender_name})` : `Petugas Loket (${rep.sender_name})`}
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

                    {/* Form Balas Interaktif */}
                    {!item.is_resolved && (resolvingId === item.id || true) && (
                      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                        <textarea
                          rows={2}
                          value={resolvingId === item.id ? replyText : ''}
                          onChange={(e) => {
                            setResolvingId(item.id);
                            setReplyText(e.target.value);
                          }}
                          placeholder="Ketik balasan untuk pasien..."
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleSendInboxReply(item.id)}
                            disabled={!replyText.trim() || resolvingId !== item.id}
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl transition"
                          >
                            Kirim Balasan ke Pasien
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCloseInboxSession(item.id)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition"
                          >
                            Selesaikan Percakapan
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs">
                Tidak ada pesan tiket antrean di Shared Inbox saat ini.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MASTER DATA */}
        {activeTab === 'master' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Jadwal Praktik Dokter</h3>
              <p className="text-xs text-slate-500">
                dr. Hendra Pratama, Sp.PD: Senin - Jumat (08:00 - 14:00 WIB).
              </p>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                <Pill className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Master Daftar Obat</h3>
              <p className="text-xs text-slate-500">
                Terhubung dengan katalog obat farmasi Klinik Sehat Bersama (Paracetamol, Amoxicillin, Cetirizine, Vitamin C, Amlodipine).
              </p>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Akun Hak Akses</h3>
              <p className="text-xs text-slate-500">
                4 Role Resmi: Admin Loket, Dokter Pemeriksa, Farmasi Apoteker, dan Pasien.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
