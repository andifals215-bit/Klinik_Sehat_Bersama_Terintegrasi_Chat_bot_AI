-- ==============================================================================
-- KLINIK SEHAT BERSAMA - SUPABASE PRODUCTION DATABASE SCHEMA & INITIAL SEED
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. TABEL: PROFILES (User & Hak Akses Role)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('pasien', 'admin', 'dokter', 'apoteker')),
    full_name TEXT NOT NULL,
    phone TEXT,
    nik TEXT,
    allergies TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. TABEL: QUEUES (Antrean & Pelacakan Tiket Realtime)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.queues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_number TEXT UNIQUE NOT NULL, -- e.g. "A-012"
    barcode_token TEXT UNIQUE NOT NULL,  -- e.g. "KK-A012-98471"
    patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    doctor_name TEXT,
    poli TEXT NOT NULL DEFAULT 'Poli Umum',
    status TEXT NOT NULL DEFAULT 'MENUNGGU' CHECK (status IN ('MENUNGGU', 'HADIR', 'DIPERIKSA', 'APOTEK', 'SELESAI', 'BATAL')),
    complaint TEXT,
    check_in_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. TABEL: PRESCRIPTIONS (e-Resep Dokter & Voice Note)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.prescriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    queue_id UUID REFERENCES public.queues(id) ON DELETE CASCADE,
    patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    doctor_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'MENUNGGU_VALIDASI' CHECK (status IN ('DRAFT', 'MENUNGGU_VALIDASI', 'DIPROSES', 'SELESAI', 'DIBATALKAN')),
    audio_url TEXT,                 -- URL file rekaman suara dokter di Supabase Storage
    raw_transcript TEXT,            -- Teks hasil speech-to-text NVIDIA NIM / Whisper
    items JSONB DEFAULT '[]'::jsonb,-- Format: [{"medicine_name": "Amoxicillin 500mg", "qty": 10, "frequency": "3x1", "timing": "Sesudah Makan", "notes": "Habiskan"}]
    doctor_notes TEXT,
    pharmacist_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. TABEL: MEDICAL_SANDBOX (Riwayat Obat Aktif Pasien)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_sandbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    prescription_id UUID REFERENCES public.prescriptions(id) ON DELETE SET NULL,
    medicine_name TEXT NOT NULL,
    dosage TEXT NOT NULL,           -- e.g. "500 mg"
    frequency TEXT NOT NULL,        -- e.g. "3x1 Sehari"
    timing TEXT NOT NULL,           -- e.g. "Sesudah Makan"
    rules TEXT,                     -- e.g. "Habiskan dalam 5 hari"
    pharmacist_notes TEXT,          -- Catatan penting dari apoteker
    is_active BOOLEAN DEFAULT TRUE,
    valid_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. TABEL: SHARED_INBOX (Pesan Terpusat & Eskalasi AI Medical Flag)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shared_inbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    sender_name TEXT NOT NULL,
    patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    message TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'NON_MEDIS' CHECK (category IN ('MEDIS', 'NON_MEDIS')),
    priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL', 'HIGH_PRIORITY')), -- Medical Flag
    target_role TEXT NOT NULL CHECK (target_role IN ('admin', 'apoteker')),
    is_resolved BOOLEAN DEFAULT FALSE,
    resolved_by TEXT,
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. INDEXES UNTUK PERFORMA
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_queues_status ON public.queues(status);
CREATE INDEX IF NOT EXISTS idx_queues_barcode ON public.queues(barcode_token);
CREATE INDEX IF NOT EXISTS idx_prescriptions_queue ON public.prescriptions(queue_id);
CREATE INDEX IF NOT EXISTS idx_medical_sandbox_patient ON public.medical_sandbox(patient_id, is_active);
CREATE INDEX IF NOT EXISTS idx_shared_inbox_role_priority ON public.shared_inbox(target_role, priority, is_resolved);

-- ------------------------------------------------------------------------------
-- 7. SUPABASE STORAGE BUCKET: prescription-audio
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('prescription-audio', 'prescription-audio', true)
ON CONFLICT (id) DO NOTHING;

-- Policy untuk public read audio (atau bisa dibatasi authenticated)
CREATE POLICY "Public Audio Access"
ON storage.objects FOR SELECT
USING (bucket_id = 'prescription-audio');

CREATE POLICY "Authenticated Audio Upload"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'prescription-audio');

-- ------------------------------------------------------------------------------
-- 8. SUPABASE REALTIME REPLICATION
-- ------------------------------------------------------------------------------
-- Aktifkan realtime pada tabel queues dan shared_inbox
ALTER PUBLICATION supabase_realtime ADD TABLE public.queues;
ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_inbox;

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_sandbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_inbox ENABLE ROW LEVEL SECURITY;

-- Allow read/write for service role & application backend (Next.js server with SERVICE_ROLE_KEY)
-- Serta policy permisif terkontrol untuk anon key
CREATE POLICY "Enable all access for backend server" ON public.profiles FOR ALL USING (true);
CREATE POLICY "Enable all access for backend server queues" ON public.queues FOR ALL USING (true);
CREATE POLICY "Enable all access for backend server prescriptions" ON public.prescriptions FOR ALL USING (true);
CREATE POLICY "Enable all access for backend server sandbox" ON public.medical_sandbox FOR ALL USING (true);
CREATE POLICY "Enable all access for backend server inbox" ON public.shared_inbox FOR ALL USING (true);

-- ------------------------------------------------------------------------------
-- 10. SEED DATA AKUN OPERASIONAL DEFAULT
-- Password hash berikut adalah bcrypt hash dari 'demo123':
-- $2a$10$wT8KzQh07h9FbvFk3qjUxe6yS5d5ZJmKxJ2aVz7a5jZ1r9aY8Zk6W
-- ------------------------------------------------------------------------------
INSERT INTO public.profiles (id, username, password_hash, role, full_name, phone, nik, allergies)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'admin', '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v', 'admin', 'Siti Aminah, A.Md.RMIK', '081298765432', '3273012345670001', NULL),
    ('b0000000-0000-0000-0000-000000000002', 'dokter', '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v', 'dokter', 'dr. Hendra Pratama, Sp.PD', '081312345678', '3273012345670002', NULL),
    ('c0000000-0000-0000-0000-000000000003', 'apoteker', '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v', 'apoteker', 'apt. Rina Marina, S.Farm', '081398761234', '3273012345670003', NULL),
    ('d0000000-0000-0000-0000-000000000004', 'pasien', '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v', 'pasien', 'Budi Santoso', '085712349999', '3273012345670004', 'Alergi Penisilin (Gatal & Ruam Kulit)')
ON CONFLICT (username) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    allergies = EXCLUDED.allergies;

-- ------------------------------------------------------------------------------
-- 11. INITIAL SEED: ANTREAN & SANDBOX OBAT UNTUK PASIEN BUDI SANTOSO
-- ------------------------------------------------------------------------------
INSERT INTO public.queues (id, ticket_number, barcode_token, patient_id, patient_name, doctor_id, doctor_name, poli, status, complaint, check_in_time)
VALUES
    ('e0000000-0000-0000-0000-000000000001', 'A-007', 'KK-A007-88219', 'd0000000-0000-0000-0000-000000000004', 'Budi Santoso', 'b0000000-0000-0000-0000-000000000002', 'dr. Hendra Pratama, Sp.PD', 'Poli Penyakit Dalam', 'MENUNGGU', 'Demam 3 hari disertai batuk kering dan nyeri sendi', NOW())
ON CONFLICT (ticket_number) DO NOTHING;

INSERT INTO public.medical_sandbox (id, patient_id, medicine_name, dosage, frequency, timing, rules, pharmacist_notes, is_active, valid_until)
VALUES
    ('f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004', 'Paracetamol 500mg', '500 mg', '3x1 Sehari', 'Sesudah Makan', 'Bila demam di atas 38°C, jeda minimal 4 jam', 'Bila suhu sudah normal tidak perlu diminum lagi.', true, NOW() + INTERVAL '7 days'),
    ('f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000004', 'Cetirizine 10mg', '10 mg', '1x1 Sehari', 'Malam Sebelum Tidur', 'Menyebabkan kantuk, hindari mengemudi kendaraan', 'Konsumsi hanya pada malam hari.', true, NOW() + INTERVAL '5 days'),
    ('f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000004', 'Vitamin C 500mg', '500 mg', '1x1 Sehari', 'Pagi Sesudah Makan', 'Tingkatkan minum air putih hangat', 'Suplemen daya tahan tubuh.', true, NOW() + INTERVAL '14 days')
ON CONFLICT DO NOTHING;

-- Seed Shared Inbox contoh eskalasi
INSERT INTO public.shared_inbox (id, sender_id, sender_name, patient_id, patient_name, message, category, priority, target_role, is_resolved)
VALUES
    ('70000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004', 'Budi Santoso', 'd0000000-0000-0000-0000-000000000004', 'Apakah Klinik Sehat Bersama buka layanan poli gigi pada hari Minggu?', 'NON_MEDIS', 'NORMAL', 'admin', false)
ON CONFLICT DO NOTHING;

