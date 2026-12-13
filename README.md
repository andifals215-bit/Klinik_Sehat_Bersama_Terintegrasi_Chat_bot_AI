# PANDUAN PENGGUNAAN & ARSITEKTUR SISTEM "KLINIK SEHAT BERSAMA"
Sistem Pelayanan Digital Terintegrasi Berbasis Next.js, Supabase, Gemini AI, & NVIDIA Speech-to-Text.

---

## 1. Kredensial Akun Default Operasional

Gunakan akun di bawah ini untuk masuk ke dashboard masing-masing role:

| Role | Nama Pengguna | Username | Password | Hak Akses Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Siti Aminah, A.Md.RMIK | `admin` | `demo123` | Scan Barcode/QR Kedatangan, Monitor Antrean Realtime, Shared Inbox Non-Medis. |
| **Dokter** | dr. Hendra Pratama, Sp.PD | `dokter` | `demo123` | Pemanggilan Pasien, e-Resep Teks, Voice Note Recorder dengan NVIDIA STT. |
| **Apoteker** | apt. Rina Marina, S.Farm | `apoteker` | `demo123` | Validasi e-Resep, Pemutaran Audio Resep, Quick Selector Aturan Minum, Pembaruan Sandbox Obat, Shared Inbox Medical Flagging. |
| **Pasien (Default)** | Budi Santoso | `pasien` | `demo123` | Ambil Tiket Antrean, QR Barcode Check-in, Sandbox Riwayat Obat Aktif, AI Clinical Assistant. |
| **Pasien (Baru)** | *Registrasi Mandiri* | *Bebas* | *Bebas* | Pasien baru dapat membuat akun sendiri via tombol **"Daftar sebagai Pasien Baru"** (`/register`). |

> **Catatan Tata Kelola Akun:**
> - Pasien baru diberikan akses registrasi mandiri (`/register`) untuk kemudahan pendaftaran tiket dan riwayat obat.
> - Akun tenaga medis (Dokter, Apoteker) dan Admin operasional bersifat tertutup dan tetap dikelola secara terpusat oleh manajemen klinik demi kepatuhan regulasi medis dan keamanan rekam medis.

---

## 2. Alur Pelayanan End-to-End

```
[1. PASIEN] -> Ambil Tiket Antrean & Bawa QR Code
       │
       ▼
[2. ADMIN LOKET] -> Scan QR Code -> Status Pasien menjadi "HADIR"
       │
       ▼
[3. DOKTER] -> Panggil Pasien -> Rekam Voice Note / Input Teks Resep -> Kirim e-Resep ke Apotek
       │
       ▼
[4. APOTEKER] -> Dengar Audio Resep -> Quick Selector Aturan Pakai (3x1, sesudah makan) -> Terbitkan ke Sandbox Pasien
       │
       ▼
[5. PASIEN] -> Terima Obat di Loket -> Pantau Jadwal Minum di Sandbox Obat -> Tanya AI Assistant
       │
       ▼ (Bila Pasien Mengeluhkan Efek Samping / Gatal / Pusing)
[6. AI CLINICAL ASSISTANT] -> Triage Bahaya -> Auto Escalate ke Shared Inbox Apoteker dengan label "HIGH_PRIORITY / Medical Flag"
```

---

## 3. Konfigurasi Lingkungan (.env.local)

Pastikan variabel lingkungan berikut telah disesuaikan di file `.env.local`:

```env
# Supabase PostgreSQL Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Google Gemini API (untuk AI Clinical Assistant Pasien)
GEMINI_API_KEY=AIzaSy...

# NVIDIA Speech-to-Text API (Whisper Large v3 via NVIDIA Build API / NIM)
NVIDIA_STT_API_KEY=nvapi-...

# JWT Secret untuk Autentikasi Session Cookie
JWT_SECRET=klinik_sehat_bersama_secure_jwt_secret_key_2026_super_safe
```

---

## 4. Langkah Setup Supabase Database & Storage

1. Buka dashboard Supabase Anda di [https://supabase.com](https://supabase.com).
2. Masuk ke menu **SQL Editor**, buka file `supabase_schema.sql` di root proyek ini, copy seluruh isinya, dan klik **Run**.
3. Buka menu **Storage**, pastikan bucket `prescription-audio` telah dibuat dengan akses publik / terautentikasi.
4. Buka menu **Database > Publications**, pastikan tabel `queues` dan `shared_inbox` telah masuk dalam publikasi `supabase_realtime`.

---

## 5. Fitur Utama Per Role

### 🏥 Dashboard Pasien (`/pasien`)
- **Tiket Antrean Realtime**: Menampilkan nomor tiket (misal `A-007`), status antrean, estimasi sisa orang di depan, dan QR Barcode check-in.
- **QR Code & Barcode Modal**: Barcode beresolusi tajam siap dipindai oleh kamera loket admin.
- **Sandbox Obat Aktif**: Kartu visual obat yang sedang dikonsumsi, dosis, frekuensi, aturan sebelum/sesudah makan, dan catatan penting dari apoteker.
- **AI Clinical Assistant**:
  - Chatbot cerdas terintegrasi Google Gemini.
  - **Strict Patient Data Isolation**: AI HANYA membaca data obat yang tercatat di Sandbox pasien yang sedang login. AI tidak dapat mengakses riwayat pasien lain.
  - **Pendeteksi Bahaya Otomatis**: Jika pasien mengetik keluhan efek samping (misal alergi, sesak, pusing hebat), sistem secara otomatis mengeskalasi pesan ke Shared Inbox Apoteker dengan status `HIGH_PRIORITY (Medical Flag)`.

### 📋 Dashboard Admin Loket (`/admin`)
- **QR Barcode Scanner**: Dukungan pemindaian langsung melalui kamera webcam/smartphone atau input token barcode manual cepat.
- **Konfirmasi Kedatangan Instan**: Begitu barcode di-scan, status antrean seketika berubah menjadi `HADIR` dan masuk ke antrean ruang dokter.
- **Realtime Monitor Antrean**: Pantau seluruh status antrean (Menunggu, Hadir, Diperiksa, Apotek, Selesai).
- **Shared Inbox Non-Medis**: Menangani pertanyaan umum pasien mengenai jadwal dokter, fasilitas, dan BPJS/asuransi.

### 🩺 Dashboard Dokter (`/dokter`)
- **Daftar Pasien Menunggu**: Memanggil pasien yang sudah hadir di klinik.
- **e-Resep Input Teks**: Penulisan resep obat manual dengan dosis dan instruksi.
- **Voice Note Recorder Medis**:
  - Dokter cukup menekan tombol mikrofon dan berbicara (contoh: *"Pasien Tn. Budi, berikan Paracetamol 500mg tiga kali sehari sesudah makan bila demam, dan Cetirizine 10mg satu kali sehari malam hari sebelum tidur"*).
  - Audio dikirim ke NVIDIA Speech-to-Text API (Whisper Large v3) dan otomatis dikonversi menjadi draf resep terstruktur.
  - Rekaman suara tersimpan di Supabase Storage untuk didengarkan oleh apoteker jika diperlukan.

### 💊 Dashboard Apoteker (`/apoteker`)
- **Verifikasi e-Resep**: Menerima resep masuk secara realtime dari dokter.
- **Pemutar Suara Voice Note**: Memutar rekaman asli instruksi dokter untuk memvalidasi e-resep.
- **Quick Selector Aturan Minum**: Tombol cepat sekali tekan (`3x1`, `2x1`, `1x1`, `Sesudah Makan`, `Sebelum Makan`, `Habiskan`, dll.).
- **Pembaruan Sandbox Pasien**: Sekali klik "Validasi & Terbitkan ke Sandbox", obat langsung muncul di aplikasi pasien dan status antrean resep diperbarui menjadi `SELESAI`.
- **Shared Inbox Medis (High Priority Flag)**: Notifikasi prioritas tinggi dengan indikator merah jika ada keluhan alergi/efek samping dari pasien. Apoteker dapat merespons dan memberikan arahan medis langsung.

---

## 6. Keamanan & Kepatuhan Privasi Data Medis
- **Enkripsi Sandi**: Password di-hash menggunakan algoritma Bcrypt.
- **JWT HTTP-Only Cookies**: Sesi pengguna diamankan dengan JSON Web Token yang ditandatangani dan diverifikasi oleh Next.js Middleware.
- **Strict Tenant & Patient Isolation**: Endpoint API memverifikasi identitas pengguna dari token terenkripsi sebelum mengakses basis data.

