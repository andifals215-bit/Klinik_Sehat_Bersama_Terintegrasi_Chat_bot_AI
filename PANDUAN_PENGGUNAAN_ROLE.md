# Panduan Penggunaan Sistem per Role — Klinik Sehat Bersama

Panduan ini disusun agar setiap pengguna (**Pasien**, **Admin Loket**, **Dokter**, dan **Apoteker**) memahami cara menggunakan dashboard masing-masing dari awal hingga akhir.

---

## Alur Singkat Pelayanan Klinik

1. **Pasien** login/daftar → mengambil nomor antrean → mendapatkan **Barcode Kedatangan**.
2. **Admin Loket** memindai/input barcode pasien → status antrean berubah menjadi **HADIR**.
3. **Dokter** memanggil pasien yang **HADIR** → memeriksa & membuat e-resep (ketik manual atau rekam suara) → mengirim ke **Apoteker**.
4. **Apoteker** memvalidasi e-resep, mengatur aturan minum obat, lalu menerbitkannya ke **Sandbox Pasien**.
5. **Pasien** melihat obat aktif di **Sandbox Riwayat Obat Aktif** dan dapat berkonsultasi dengan **AI Clinical Assistant** (jika ada keluhan efek samping, pesan otomatis diteruskan ke Apoteker).

---

## 1. Panduan untuk PASIEN (`/pasien`)

### A. Masuk atau Daftar Akun
- **Sudah punya akun / akun demo:** Login di `/login` (akun demo: username `pasien`, password `demo123`).
- **Pasien baru:** Klik **"Daftar sebagai Pasien Baru"** (`/register`), isi data diri (nama lengkap, username, password, dan info alergi jika ada), lalu login.

### B. Mengambil Nomor Antrean & Barcode Check-in
1. Di bagian **Status Antrean Saya**, klik tombol untuk **Ambil Nomor Antrean Baru**.
2. Pilih poli/dokter yang dituju dan isi keluhan awal, lalu kirim.
3. Setelah tiket terbuat, Anda akan melihat nomor antrean (misal `A-007`) dan status awal **MENUNGGU**.
4. Klik tombol untuk menampilkan **Barcode Kedatangan Pasien**, lalu tunjukkan barcode tersebut kepada petugas loket Admin saat tiba di klinik.

### C. Melihat Obat Aktif (Sandbox Riwayat Obat Aktif)
1. Setelah dokter mengirim resep dan apoteker memvalidasinya, daftar obat Anda akan muncul otomatis di panel **Sandbox Riwayat Obat Aktif**.
2. Di setiap kartu obat tertera nama obat, dosis, frekuensi minum (misal `3x1 Sehari`), waktu konsumsi (`Sesudah Makan` / `Sebelum Makan`), aturan khusus, dan catatan apoteker.

### D. Menggunakan AI Clinical Assistant
1. Di panel **AI Clinical Assistant**, ketik pertanyaan seputar aturan minum obat aktif Anda (misal: *"Paracetamol diminum kapan?"*).
2. **Privasi Terisolasi:** AI hanya membaca daftar obat aktif milik Anda sendiri.
3. **Jika Ada Keluhan / Efek Samping:** Ketik keluhan Anda (misal pusing berat, gatal, ruam, mual, sesak). AI akan memberikan langkah pertolongan pertama dan **otomatis meneruskan pesan ke Apoteker dengan status prioritas tinggi (`HIGH_PRIORITY`)**. Balasan dari Apoteker akan muncul langsung di jendela chat ini.

---

## 2. Panduan untuk ADMIN LOKET (`/admin`)

**Akun demo:** username `admin`, password `demo123`.

Dashboard Admin memiliki 3 tab utama:

### Tab 1: Antrean & Check-in (`Barcode Scanner Loket` & `Daftar Antrean Hari Ini`)
1. **Check-in Pasien dengan Barcode:**
   - Pada panel **Barcode Scanner Loket**, gunakan kamera untuk memindai QR/Barcode pasien, **atau** ketik/tempel kode token barcode pasien secara manual pada kolom input cepat.
   - Setelah dipindai/dikirim, status pasien otomatis berubah dari **MENUNGGU** menjadi **HADIR** dan langsung muncul di antrean Dokter.
2. **Memantau Antrean:**
   - Di **Daftar Antrean Hari Ini**, pantau seluruh pasien beserta status terkininya (`MENUNGGU`, `HADIR`, `DIPERIKSA`, `APOTEK`, `SELESAI`, `BATAL`).

### Tab 2: Shared Inbox Non-Medis Pasien
- Berisi pertanyaan umum/administratif dari pasien (seperti jadwal poli, jam operasional, atau administrasi).
- Buka pesan yang masuk, berikan balasan atau tandai selesai setelah ditangani.

### Tab 3: Data Master (`Jadwal Praktik Dokter`, `Master Daftar Obat`, `Akun Hak Akses`)
- Digunakan sebagai referensi cepat untuk melihat jadwal praktik dokter, katalog obat yang terhubung di farmasi, dan daftar 4 role resmi di klinik.

---

## 3. Panduan untuk DOKTER (`/dokter`)

**Akun demo:** username `dokter`, password `demo123`.

### A. Memanggil Pasien
1. Lihat daftar pasien di panel **Antrean Masuk** (prioritaskan pasien yang sudah berstatus **HADIR**).
2. Klik tombol **Panggil Pasien** pada pasien yang akan diperiksa. Status tombol akan berubah menjadi **Sedang Diperiksa** dan nama pasien aktif tampil di panel kanan.

### B. Membuat e-Resep Digital (2 Cara)
Di panel **Penerbitan e-Resep Digital**, Anda bisa memilih salah satu atau menggabungkan keduanya:

1. **Cara Suara (Voice Note STT — NVIDIA Whisper Large v3):**
   - Klik **"Mulai Rekam Suara Resep"** dan izinkan akses mikrofon browser.
   - Sebutkan resep dengan jelas (contoh: *"Paracetamol 500mg tiga kali sehari sesudah makan bila demam, dan Cetirizine 10mg satu kali sehari malam sebelum tidur"*).
   - Klik **"Selesai Merekam"**. Sistem akan mentranskripsikan suara menjadi teks (**Hasil Transkripsi Suara**) dan mengisi draf item obat secara otomatis.
   - Rekaman suara juga tersimpan agar Apoteker dapat memutarnya kembali jika perlu verifikasi.
2. **Cara Manual (Ketik Teks):**
   - Tambahkan atau edit nama obat, jumlah, frekuensi, waktu minum, dan catatan dokter langsung pada form item resep.

### C. Mengirim Resep ke Apoteker
- Periksa kembali daftar obat dan catatan dokter.
- Klik **"Kirim e-Resep ke Dashboard Apoteker"**. Resep langsung masuk ke antrean Apoteker secara realtime.

---

## 4. Panduan untuk APOTEKER (`/apoteker`)

**Akun demo:** username `apoteker`, password `demo123`.

Dashboard Apoteker memiliki 2 tab utama:

### Tab 1: Verifikasi e-Resep (`Antrean Resep`)
1. Pilih pasien dari daftar **Antrean Resep** di sebelah kiri.
2. **Cek & Dengar Resep:**
   - Baca draf item obat dan transkripsi teks dari dokter.
   - Jika dokter mengirim rekaman suara, putar audio voice note tersebut untuk memastikan kesesuaian dosis dan nama obat.
3. **Atur Aturan Minum (`Validasi Obat & Aturan Minum`):**
   - Gunakan **Quick Selector** (tombol cepat seperti `3x1`, `2x1`, `1x1`, `Sesudah Makan`, `Sebelum Makan`, dll.) atau isi input kustom sesuai kebutuhan pasien.
   - Tambahkan **Catatan Apoteker** bila diperlukan (misal: *"Habiskan dalam 5 hari"* atau *"Menyebabkan kantuk"*).
4. **Terbitkan ke Pasien:**
   - Klik **"Validasi & Terbitkan ke Sandbox Pasien"**.
   - Obat langsung muncul di dashboard pasien dan status resep berubah menjadi **SELESAI** (`Resep Telah Selesai Diterbitkan`).

### Tab 2: Shared Inbox Medis (Eskalasi Efek Samping Obat)
1. Jika pasien mengeluhkan efek samping atau gejala serius di AI Clinical Assistant, akan muncul notifikasi merah/prioritas tinggi (**HIGH_PRIORITY / Medical Flag**).
2. Buka tab **Shared Inbox Medis**, klik **"Buka & Balas Pasien"** pada laporan tersebut.
3. Tulis arahan medis/farmasi yang tepat dan kirimkan balasan. Balasan akan langsung diterima di chat pasien dan kasus ditandai selesai ditangani.
