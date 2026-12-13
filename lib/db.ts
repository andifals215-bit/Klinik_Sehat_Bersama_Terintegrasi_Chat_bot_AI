import { supabaseAdmin, isSupabaseConfigured } from './supabaseClient';
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';

// Tipe Data Terstruktur
export interface Profile {
  id: string;
  username: string;
  password_hash: string;
  role: 'pasien' | 'admin' | 'dokter' | 'apoteker';
  full_name: string;
  phone?: string;
  nik?: string;
  allergies?: string;
}

export interface QueueItem {
  id: string;
  ticket_number: string;
  barcode_token: string;
  patient_id: string;
  patient_name: string;
  doctor_id?: string;
  doctor_name?: string;
  poli: string;
  status: 'MENUNGGU' | 'HADIR' | 'DIPERIKSA' | 'APOTEK' | 'SELESAI' | 'BATAL';
  complaint?: string;
  check_in_time?: string | null;
  created_at: string;
}

export interface PrescriptionItem {
  medicine_name: string;
  qty: number;
  frequency: string;
  timing: string;
  notes?: string;
}

export interface Prescription {
  id: string;
  queue_id: string;
  patient_id: string;
  patient_name: string;
  doctor_id: string;
  doctor_name: string;
  status: 'DRAFT' | 'MENUNGGU_VALIDASI' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
  audio_url?: string;
  raw_transcript?: string;
  items: PrescriptionItem[];
  doctor_notes?: string;
  pharmacist_notes?: string;
  created_at: string;
}

export interface MedicalSandboxItem {
  id: string;
  patient_id: string;
  patient_name?: string;
  prescription_id?: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  timing: string;
  rules?: string;
  pharmacist_notes?: string;
  is_active: boolean;
  valid_until?: string;
  created_at: string;
}

export interface InboxReply {
  id: string;
  sender_role: 'admin' | 'apoteker' | 'pasien';
  sender_name: string;
  message: string;
  created_at: string;
}

export interface SharedInboxItem {
  id: string;
  sender_id?: string;
  sender_name: string;
  patient_id: string;
  patient_name: string;
  message: string;
  category: 'MEDIS' | 'NON_MEDIS';
  priority: 'NORMAL' | 'HIGH_PRIORITY';
  target_role: 'admin' | 'apoteker';
  is_resolved: boolean;
  resolved_by?: string;
  resolution_notes?: string;
  replies?: InboxReply[];
  created_at: string;
  updated_at?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai' | 'apoteker' | 'admin' | 'system';
  sender_name: string;
  text: string;
  time: string;
  isDanger?: boolean;
  created_at: string;
}

// In-Memory Seed State untuk fallback langsung & high reliability
const memoryProfiles: Profile[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    username: 'admin',
    password_hash: '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
    role: 'admin',
    full_name: 'Siti Aminah, A.Md.RMIK',
    phone: '081298765432',
    nik: '3273012345670001',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000002',
    username: 'dokter',
    password_hash: '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
    role: 'dokter',
    full_name: 'dr. Hendra Pratama, Sp.PD',
    phone: '081312345678',
    nik: '3273012345670002',
  },
  {
    id: 'c0000000-0000-0000-0000-000000000003',
    username: 'apoteker',
    password_hash: '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
    role: 'apoteker',
    full_name: 'apt. Rina Marina, S.Farm',
    phone: '081398761234',
    nik: '3273012345670003',
  },
  {
    id: 'd0000000-0000-0000-0000-000000000004',
    username: 'pasien',
    password_hash: '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
    role: 'pasien',
    full_name: 'Budi Santoso',
    phone: '085712349999',
    nik: '3273012345670004',
    allergies: 'Alergi Penisilin (Gatal & Ruam Kulit)',
  },
];

let memoryQueues: QueueItem[] = [];

let memoryPrescriptions: Prescription[] = [];

let memoryMedicalSandbox: MedicalSandboxItem[] = [];

let memorySharedInbox: SharedInboxItem[] = [];

// Helper fungsi manajemen profil lokal terverifikasi (persistent across reloads)
function getLocalProfiles(): Profile[] {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_profiles.json');
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Error reading local_profiles.json:', e);
  }
  return memoryProfiles;
}

function saveLocalProfile(profile: Profile) {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_profiles.json');
    let list: Profile[] = [];
    if (fs.existsSync(filePath)) {
      try {
        list = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      } catch {}
    }
    const idx = list.findIndex(
      (p) =>
        p.id === profile.id ||
        p.username.toLowerCase() === profile.username.toLowerCase()
    );
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...profile };
    } else {
      list.push(profile);
    }
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving to local_profiles.json:', e);
  }
}

// DATA ACCESS FUNCTIONS
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const cleanInput = username.trim().toLowerCase();
  if (!cleanInput) return null;

  // 1. Cek dari local profiles cache (Mendukung Username maupun Nama Lengkap)
  const localList = getLocalProfiles();
  const localMatch = localList.find(
    (p) =>
      p.username.toLowerCase() === cleanInput ||
      p.full_name.toLowerCase() === cleanInput
  );
  if (localMatch) {
    return localMatch;
  }

  // 2. Cek ke Supabase jika terkonfigurasi
  if (isSupabaseConfigured()) {
    try {
      // Cari baik dengan username maupun full_name (case insensitive)
      let { data, error } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .or(`username.ilike.${cleanInput},full_name.ilike.${cleanInput}`)
        .maybeSingle();

      if (!data) {
        const { data: byUser } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('username', username.trim())
          .maybeSingle();
        data = byUser;
      }

      if (!data) {
        const { data: byName } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .ilike('full_name', `%${username.trim()}%`)
          .maybeSingle();
        data = byName;
      }

      if (!error && data) {
        const roleMap: Record<string, 'pasien' | 'admin' | 'dokter' | 'apoteker'> = {
          patient: 'pasien',
          pasien: 'pasien',
          doctor: 'dokter',
          dokter: 'dokter',
          pharmacist: 'apoteker',
          apoteker: 'apoteker',
          admin: 'admin',
        };

        const localCached = localList.find(
          (p) =>
            p.id === data.id ||
            p.username.toLowerCase() === data.username.toLowerCase() ||
            p.full_name.toLowerCase() === data.full_name?.toLowerCase()
        );

        return {
          id: data.id,
          username: data.username,
          password_hash:
            data.password_hash ||
            localCached?.password_hash ||
            '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
          role: roleMap[data.role] || 'pasien',
          full_name: data.full_name,
          phone: data.phone_number || data.phone || '',
          nik: data.nik || '',
          allergies: data.allergies || '',
        };
      }
    } catch (err) {
      console.error('getProfileByUsername error:', err);
    }
  }

  return (
    memoryProfiles.find(
      (p) =>
        p.username.toLowerCase() === cleanInput ||
        p.full_name.toLowerCase() === cleanInput
    ) || null
  );
}

export async function getProfileById(id: string): Promise<Profile | null> {
  const localList = getLocalProfiles();
  const localMatch = localList.find((p) => p.id === id);
  if (localMatch) return localMatch;

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!error && data) {
        const roleMap: Record<string, 'pasien' | 'admin' | 'dokter' | 'apoteker'> = {
          patient: 'pasien',
          pasien: 'pasien',
          doctor: 'dokter',
          dokter: 'dokter',
          pharmacist: 'apoteker',
          apoteker: 'apoteker',
          admin: 'admin',
        };

        return {
          id: data.id,
          username: data.username,
          password_hash: data.password_hash || '$2a$10$7Z2vA8X4c5R0QY1M7rQjO.B6zM8l8rM0a3e8h3o3p3q3r3s3t3u3v',
          role: roleMap[data.role] || 'pasien',
          full_name: data.full_name,
          phone: data.phone_number || data.phone || '',
          nik: data.nik || '',
          allergies: data.allergies || '',
        };
      }
    } catch {}
  }
  return memoryProfiles.find((p) => p.id === id) || null;
}

export async function createPatientProfile(data: {
  username: string;
  password_hash: string;
  full_name: string;
  phone?: string;
  nik?: string;
  allergies?: string;
}): Promise<Profile> {
  const generatedUuid = randomUUID();
  const cleanUsername = data.username.toLowerCase().trim();
  const cleanFullName = data.full_name.trim();
  const cleanPhone = data.phone?.trim() || '';

  const newProfile: Profile = {
    id: generatedUuid,
    username: cleanUsername,
    password_hash: data.password_hash,
    role: 'pasien', // Hak akses Pasien
    full_name: cleanFullName,
    phone: cleanPhone,
    nik: data.nik?.trim() || '',
    allergies: data.allergies?.trim() || '',
  };

  // Simpan secara permanen ke local profiles
  saveLocalProfile(newProfile);

  if (isSupabaseConfigured()) {
    try {
      // Simpan langsung ke Supabase dengan kolom yang ada di database
      const payload: any = {
        id: generatedUuid,
        username: cleanUsername,
        full_name: cleanFullName,
        role: 'patient',
        phone_number: cleanPhone || null,
      };

      const { data: inserted, error } = await supabaseAdmin
        .from('profiles')
        .insert(payload)
        .select()
        .single();

      if (!error && inserted) {
        console.log('Successfully saved to Supabase profiles:', inserted.username);
        return {
          ...newProfile,
          id: inserted.id,
        };
      } else if (error) {
        console.error('Supabase profile insert error:', error.message);
      }
    } catch (err) {
      console.error('createPatientProfile error:', err);
    }
  }

  memoryProfiles.push(newProfile);
  return newProfile;
}

// Local persistence helpers for high reliability & zero data loss across reloads/reboots
function getLocalQueues(): QueueItem[] {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_queues.json');
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch {}
  return memoryQueues;
}

function saveLocalQueues(list: QueueItem[]) {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_queues.json');
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('saveLocalQueues error:', e);
  }
}

function getLocalPrescriptions(): Prescription[] {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_prescriptions.json');
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch {}
  return memoryPrescriptions;
}

function saveLocalPrescriptions(list: Prescription[]) {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_prescriptions.json');
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('saveLocalPrescriptions error:', e);
  }
}

function getLocalSandbox(): MedicalSandboxItem[] {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_sandbox.json');
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch {}
  return memoryMedicalSandbox;
}

function saveLocalSandbox(list: MedicalSandboxItem[]) {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_sandbox.json');
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('saveLocalSandbox error:', e);
  }
}

function getLocalInbox(): SharedInboxItem[] {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_inbox.json');
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch {}
  return memorySharedInbox;
}

function saveLocalInbox(list: SharedInboxItem[]) {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_inbox.json');
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
  } catch (e) {
    console.error('saveLocalInbox error:', e);
  }
}

export async function getQueues(): Promise<QueueItem[]> {
  const localList = getLocalQueues();

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAdmin
        .from('queues')
        .select('*, profiles(id, full_name, username)')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped: QueueItem[] = data.map((q: any) => {
          const profile = q.profiles || {};
          return {
            id: q.id,
            ticket_number: q.ticket_number || q.queue_number || 'A-001',
            barcode_token: q.barcode_token || q.barcode_code || 'KK-A001',
            patient_id: q.patient_id || profile.id || '',
            patient_name: profile.full_name || q.patient_name || 'Pasien',
            doctor_name: q.doctor_name || 'dr. Hendra Pratama, Sp.PD',
            poli: q.poli || 'Poli Penyakit Dalam',
            status: q.status === 'waiting' ? 'MENUNGGU' : q.status === 'checked_in' ? 'HADIR' : (q.status || 'MENUNGGU'),
            complaint: q.complaint || 'Pemeriksaan umum',
            created_at: q.created_at || new Date().toISOString(),
          };
        });

        // Gabungkan dengan data lokal agar status terbaru (seperti HADIR, DIPERIKSA, dll) selalu disinkronkan
        const merged: QueueItem[] = mapped.map((m) => {
          const loc = localList.find(
            l => l.id === m.id || l.barcode_token === m.barcode_token || l.ticket_number === m.ticket_number
          );
          if (loc) {
            return {
              ...m,
              status: loc.status,
              patient_name: loc.patient_name || m.patient_name,
              check_in_time: loc.check_in_time || m.check_in_time,
            };
          }
          return m;
        });

        for (const loc of localList) {
          if (!merged.some(m => m.id === loc.id || m.barcode_token === loc.barcode_token || m.ticket_number === loc.ticket_number)) {
            merged.push(loc);
          }
        }
        return merged;
      }
    } catch (err) {
      console.error('getQueues error:', err);
    }
  }
  return localList;
}

export async function getQueueByBarcode(barcodeToken: string): Promise<QueueItem | null> {
  const cleanToken = barcodeToken.trim();
  const localList = getLocalQueues();
  const foundLocal = localList.find(
    q => q.barcode_token.toLowerCase() === cleanToken.toLowerCase() ||
         q.ticket_number.toLowerCase() === cleanToken.toLowerCase()
  );

  if (isSupabaseConfigured()) {
    try {
      // Cari dengan relasi ke tabel profiles agar nama pasien akurat sesuai akun pemilik barcode
      let { data, error } = await supabaseAdmin
        .from('queues')
        .select('*, profiles(id, full_name, username)')
        .or(`barcode_token.eq.${cleanToken},barcode_code.eq.${cleanToken}`)
        .maybeSingle();

      if (!data) {
        const fallback = await supabaseAdmin
          .from('queues')
          .select('*, profiles(id, full_name, username)')
          .eq('ticket_number', cleanToken)
          .maybeSingle();
        data = fallback.data;
      }

      if (data) {
        const profile = data.profiles || {};
        return {
          id: data.id,
          ticket_number: data.ticket_number || data.queue_number || 'A-001',
          barcode_token: data.barcode_token || data.barcode_code || cleanToken,
          patient_id: data.patient_id || profile.id || '',
          patient_name: profile.full_name || data.patient_name || foundLocal?.patient_name || 'Pasien Terdaftar',
          doctor_name: data.doctor_name || 'dr. Hendra Pratama, Sp.PD',
          poli: data.poli || 'Poli Penyakit Dalam',
          status: data.status === 'checked_in' ? 'HADIR' : (data.status || 'MENUNGGU'),
          created_at: data.created_at || new Date().toISOString(),
        };
      }
    } catch (err) {
      console.error('getQueueByBarcode error:', err);
    }
  }
  return foundLocal || null;
}

export async function updateQueueStatus(
  id: string,
  status: QueueItem['status'],
  checkInTime?: string,
  barcodeToken?: string
): Promise<QueueItem | null> {
  // Update local file first for instant synchronization
  const localList = getLocalQueues();
  const cleanToken = barcodeToken ? barcodeToken.trim().toLowerCase() : '';
  const cleanId = id ? id.trim().toLowerCase() : '';

  const idx = localList.findIndex(
    (q) =>
      q.id.toLowerCase() === cleanId ||
      (cleanToken && q.barcode_token.toLowerCase() === cleanToken) ||
      q.barcode_token.toLowerCase() === cleanId ||
      q.ticket_number.toLowerCase() === cleanId
  );

  let updatedItem: QueueItem | null = null;
  if (idx !== -1) {
    localList[idx].status = status;
    if (checkInTime) localList[idx].check_in_time = checkInTime;
    updatedItem = localList[idx];
    saveLocalQueues(localList);
  }

  if (isSupabaseConfigured()) {
    try {
      const dbStatus = status === 'HADIR' ? 'checked_in' : status === 'DIPERIKSA' ? 'in_consultation' : status === 'SELESAI' ? 'completed' : status.toLowerCase();
      
      let { data, error } = await supabaseAdmin
        .from('queues')
        .update({ status: status })
        .eq('id', id)
        .select('*, profiles(id, full_name, username)')
        .maybeSingle();

      if (cleanToken) {
        await supabaseAdmin
          .from('queues')
          .update({ status: status })
          .or(`barcode_token.eq.${barcodeToken},barcode_code.eq.${barcodeToken}`);
      }

      if (error) {
        await supabaseAdmin
          .from('queues')
          .update({ status: dbStatus })
          .eq('id', id);
      }

      if (data) {
        const profile = data.profiles || {};
        return {
          id: data.id,
          ticket_number: data.ticket_number || data.queue_number,
          barcode_token: data.barcode_token || data.barcode_code,
          patient_id: data.patient_id || profile.id || '',
          patient_name: profile.full_name || data.patient_name || (updatedItem ? updatedItem.patient_name : 'Pasien'),
          poli: data.poli || 'Poli Penyakit Dalam',
          status: status,
          created_at: data.created_at,
        };
      }
    } catch (err) {
      console.error('updateQueueStatus error:', err);
    }
  }

  return updatedItem;
}

export async function createQueue(item: Omit<QueueItem, 'id' | 'created_at'>): Promise<QueueItem> {
  const generatedId = randomUUID();
  const newItem: QueueItem = {
    ...item,
    id: generatedId,
    created_at: new Date().toISOString(),
  };

  // 1. Simpan ke local persistent storage langsung (pasti tersimpan dan tidak hilang saat restart/logout)
  const localList = getLocalQueues();
  localList.unshift(newItem);
  saveLocalQueues(localList);

  // 2. Simpan ke Supabase jika terkonfigurasi
  if (isSupabaseConfigured()) {
    try {
      const primaryPayload: any = {
        id: generatedId,
        ticket_number: item.ticket_number,
        barcode_token: item.barcode_token,
        patient_id: item.patient_id?.includes('-') ? item.patient_id : null,
        patient_name: item.patient_name || 'Pasien',
        doctor_id: item.doctor_id?.includes('-') ? item.doctor_id : null,
        doctor_name: item.doctor_name || 'dr. Hendra Pratama, Sp.PD',
        poli: item.poli || 'Poli Penyakit Dalam',
        status: 'MENUNGGU',
        complaint: item.complaint || '',
      };

      let { data, error } = await supabaseAdmin
        .from('queues')
        .insert(primaryPayload)
        .select('*, profiles(id, full_name, username)')
        .single();

      if (error) {
        const altPayload: any = {
          id: generatedId,
          patient_id: item.patient_id?.includes('-') ? item.patient_id : null,
          queue_number: item.ticket_number,
          barcode_code: item.barcode_token,
          status: 'waiting',
        };
        const res2 = await supabaseAdmin
          .from('queues')
          .insert(altPayload)
          .select('*, profiles(id, full_name, username)')
          .single();
        if (!res2.error && res2.data) {
          data = res2.data;
          error = null;
        }
      }

      if (!error && data) {
        const profile = data.profiles || {};
        return {
          ...newItem,
          id: data.id,
          patient_name: profile.full_name || item.patient_name,
        };
      } else if (error) {
        console.error('createQueue insert error:', error.message);
      }
    } catch (err) {
      console.error('createQueue error:', err);
    }
  }

  return newItem;
}

export async function getPrescriptions(): Promise<Prescription[]> {
  const localList = getLocalPrescriptions();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAdmin
        .from('prescriptions')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        const localProfiles = getLocalProfiles();
        const mapped: Prescription[] = data.map((row: any) => {
          let parsed: any = {};
          if (row.raw_notes) {
            try {
              if (row.raw_notes.trim().startsWith('{')) {
                parsed = JSON.parse(row.raw_notes);
              } else {
                parsed = { doctor_notes: row.raw_notes };
              }
            } catch {}
          }
          const patientProf = localProfiles.find((p) => p.id === row.patient_id);
          const doctorProf = localProfiles.find((p) => p.id === row.doctor_id);
          return {
            id: row.id,
            queue_id: parsed.queue_id || '',
            patient_id: row.patient_id || '',
            patient_name: parsed.patient_name || patientProf?.full_name || 'Pasien',
            doctor_id: row.doctor_id || '',
            doctor_name: parsed.doctor_name || doctorProf?.full_name || 'dr. Hendra Pratama, Sp.PD',
            status: row.status === 'completed' ? 'SELESAI' : 'MENUNGGU_VALIDASI',
            audio_url: row.audio_url || undefined,
            raw_transcript: parsed.raw_transcript || '',
            items: parsed.items || [],
            doctor_notes: parsed.doctor_notes || '',
            pharmacist_notes: parsed.pharmacist_notes || '',
            created_at: row.created_at,
          };
        });

        const merged = [...mapped];
        for (const loc of localList) {
          if (!merged.some((m) => m.id === loc.id)) {
            merged.push(loc);
          }
        }
        return merged;
      }
    } catch (err) {
      console.error('getPrescriptions Supabase error:', err);
    }
  }
  return localList;
}

export async function createPrescription(
  data: Omit<Prescription, 'id' | 'created_at'>
): Promise<Prescription> {
  const generatedId = randomUUID();
  const newPrescription: Prescription = {
    ...data,
    id: generatedId,
    created_at: new Date().toISOString(),
  };

  const localList = getLocalPrescriptions();
  localList.unshift(newPrescription);
  saveLocalPrescriptions(localList);

  if (isSupabaseConfigured()) {
    try {
      const sanitizedDoctorId =
        data.doctor_id && data.doctor_id.length > 25
          ? data.doctor_id
          : 'bf7a7e39-1906-45aa-9fdd-476299c278bf'; // dr. Hendra in Supabase
      const sanitizedPatientId =
        data.patient_id && data.patient_id.length > 25
          ? data.patient_id
          : 'ba9bdbaf-f1b0-43e9-bbbb-9689d48f7bc0'; // default patient in Supabase

      const rawNotesPayload = JSON.stringify({
        queue_id: data.queue_id,
        patient_name: data.patient_name,
        doctor_name: data.doctor_name,
        items: data.items || [],
        doctor_notes: data.doctor_notes || '',
        raw_transcript: data.raw_transcript || '',
        pharmacist_notes: data.pharmacist_notes || '',
      });

      const payload: any = {
        id: generatedId,
        doctor_id: sanitizedDoctorId,
        patient_id: sanitizedPatientId,
        raw_notes: rawNotesPayload,
        audio_url: data.audio_url || null,
        status: data.status === 'SELESAI' ? 'completed' : 'pending',
      };

      const { data: inserted, error } = await supabaseAdmin
        .from('prescriptions')
        .insert(payload)
        .select()
        .single();
      if (error) console.error('createPrescription Supabase error:', error);
      else console.log('Successfully saved prescription to Supabase:', inserted?.id);
    } catch (err) {
      console.error('createPrescription Supabase error:', err);
    }
  }

  return newPrescription;
}

export async function updatePrescription(
  id: string,
  update: Partial<Prescription>
): Promise<Prescription | null> {
  const localList = getLocalPrescriptions();
  const idx = localList.findIndex((p) => p.id === id);
  let updatedPrescription: Prescription | null = null;
  if (idx !== -1) {
    localList[idx] = { ...localList[idx], ...update };
    updatedPrescription = localList[idx];
    saveLocalPrescriptions(localList);
  }

  if (isSupabaseConfigured()) {
    try {
      const existing = localList[idx];
      const rawNotesPayload = JSON.stringify({
        queue_id: existing?.queue_id,
        patient_name: existing?.patient_name,
        doctor_name: existing?.doctor_name,
        items: update.items || existing?.items || [],
        doctor_notes: update.doctor_notes || existing?.doctor_notes || '',
        raw_transcript: existing?.raw_transcript || '',
        pharmacist_notes: update.pharmacist_notes || existing?.pharmacist_notes || '',
      });

      const payload: any = {
        status: update.status === 'SELESAI' ? 'completed' : 'pending',
        raw_notes: rawNotesPayload,
      };

      const { data, error } = await supabaseAdmin
        .from('prescriptions')
        .update(payload)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) console.error('updatePrescription Supabase error:', error);
    } catch (err) {
      console.error('updatePrescription Supabase error:', err);
    }
  }

  return updatedPrescription;
}

export async function getMedicalSandboxByPatient(patientId: string): Promise<MedicalSandboxItem[]> {
  const cleanId = (patientId || '').toLowerCase().trim();
  const localList = getLocalSandbox().filter(
    (m) =>
      m.patient_id === patientId ||
      m.patient_id === 'all' ||
      (m.patient_name && m.patient_name.toLowerCase().trim() === cleanId)
  );

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAdmin
        .from('medical_sandbox')
        .select('*')
        .eq('patient_id', patientId);
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped: MedicalSandboxItem[] = data.map((row: any) => {
          let frequency = '3x1 Sehari';
          let rules = row.notes || 'Habiskan sesuai anjuran';
          let pharmacistNotes = '';
          if (row.notes) {
            const parts = row.notes.split('. Catatan:');
            if (parts.length > 1) {
              pharmacistNotes = parts[1].trim();
              const rulePart = parts[0].trim();
              const freqSplit = rulePart.split(' - ');
              if (freqSplit.length > 1) {
                frequency = freqSplit[0].trim();
                rules = freqSplit[1].trim();
              } else {
                rules = rulePart;
              }
            }
          }
          return {
            id: row.id,
            patient_id: row.patient_id,
            prescription_id: row.prescription_id || undefined,
            medicine_name: row.medicine_name,
            dosage: row.dosage || 'Standar',
            frequency,
            timing: row.timing || 'Sesudah Makan',
            rules,
            pharmacist_notes: pharmacistNotes,
            is_active: true,
            created_at: row.updated_at || new Date().toISOString(),
          };
        });

        const merged = [...mapped];
        for (const loc of localList) {
          if (!merged.some((m) => m.id === loc.id)) {
            merged.push(loc);
          }
        }
        return merged;
      }
    } catch {}
  }

  return localList;
}

export async function addToMedicalSandbox(
  items: Array<Omit<MedicalSandboxItem, 'id' | 'created_at'>>
): Promise<MedicalSandboxItem[]> {
  const createdItems = items.map((item) => ({
    ...item,
    id: randomUUID(),
    created_at: new Date().toISOString(),
  }));

  const localList = getLocalSandbox();
  localList.unshift(...createdItems);
  saveLocalSandbox(localList);

  if (isSupabaseConfigured()) {
    try {
      const supabasePayload = createdItems.map((item) => {
        const sanitizedPatientId =
          item.patient_id && item.patient_id.length > 25
            ? item.patient_id
            : 'ba9bdbaf-f1b0-43e9-bbbb-9689d48f7bc0';
        const sanitizedPrescriptionId =
          item.prescription_id && item.prescription_id.length > 25
            ? item.prescription_id
            : null;

        const combinedNotes = `${item.frequency || '3x1'} - ${item.rules || 'Habiskan sesuai anjuran'}.${item.pharmacist_notes ? ` Catatan: ${item.pharmacist_notes}` : ''}`;

        return {
          id: item.id,
          patient_id: sanitizedPatientId,
          prescription_id: sanitizedPrescriptionId,
          medicine_name: item.medicine_name,
          dosage: item.dosage || 'Standar',
          timing: item.timing || 'Sesudah Makan',
          notes: combinedNotes,
        };
      });

      const { data, error } = await supabaseAdmin
        .from('medical_sandbox')
        .insert(supabasePayload)
        .select();
      if (error) {
        console.error('addToMedicalSandbox Supabase error:', error);
      } else {
        console.log('Successfully saved to Supabase medical_sandbox:', data?.length, 'rows');
      }
    } catch (err) {
      console.error('addToMedicalSandbox Supabase error:', err);
    }
  }

  return createdItems;
}

export async function getSharedInbox(targetRole?: 'admin' | 'apoteker'): Promise<SharedInboxItem[]> {
  const localList = getLocalInbox();

  const parseItemReplies = (item: any): SharedInboxItem => {
    let replies: InboxReply[] = Array.isArray(item.replies) ? item.replies : [];
    if (replies.length === 0 && item.resolution_notes) {
      try {
        if (item.resolution_notes.trim().startsWith('[')) {
          replies = JSON.parse(item.resolution_notes);
        } else {
          replies = [
            {
              id: 'rep-initial',
              sender_role: item.target_role || 'apoteker',
              sender_name: item.resolved_by || 'Tenaga Medis',
              message: item.resolution_notes,
              created_at: item.updated_at || item.created_at,
            },
          ];
        }
      } catch {}
    }
    return {
      ...item,
      replies,
    };
  };

  if (isSupabaseConfigured()) {
    try {
      let query = supabaseAdmin
        .from('shared_inbox')
        .select('*')
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false });
      
      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        const localProfiles = getLocalProfiles();
        const mappedFromSupabase: SharedInboxItem[] = data.map((row: any) => {
          let replies: InboxReply[] = [];
          if (row.ai_response && row.ai_response.trim().startsWith('[')) {
            try {
              replies = JSON.parse(row.ai_response);
            } catch {}
          }
          const prof = localProfiles.find((p) => p.id === row.patient_id);
          const isResolved = row.status === 'resolved';
          return {
            id: row.id,
            patient_id: row.patient_id,
            patient_name: prof?.full_name || 'Pasien',
            sender_id: row.patient_id,
            sender_name: prof?.full_name || 'Pasien',
            message: row.user_message || row.message || '',
            category: row.priority === 'HIGH_PRIORITY' ? 'MEDIS' : 'NON_MEDIS',
            priority: row.priority === 'HIGH_PRIORITY' ? 'HIGH_PRIORITY' : 'NORMAL',
            target_role: row.assigned_role === 'pharmacist' ? 'apoteker' : 'admin',
            is_resolved: isResolved,
            resolved_by: isResolved ? (row.assigned_role === 'pharmacist' ? 'apt. Rina Marina, S.Farm' : 'Admin Loket') : undefined,
            resolution_notes: row.ai_response,
            replies,
            created_at: row.created_at,
          };
        });

        // Gabungkan dengan item lokal yang belum sempat tersinkron
        const merged = [...mappedFromSupabase];
        for (const loc of localList) {
          if (!merged.some((m) => m.id === loc.id)) {
            merged.push(loc);
          }
        }

        return merged
          .filter((i: any) => 
            !targetRole || 
            i.target_role === targetRole || 
            i.priority === 'HIGH_PRIORITY'
          ).sort((a: any, b: any) => {
            if (a.priority === 'HIGH_PRIORITY' && b.priority !== 'HIGH_PRIORITY') return -1;
            if (b.priority === 'HIGH_PRIORITY' && a.priority !== 'HIGH_PRIORITY') return 1;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
      }
    } catch (err) {
      console.error('getSharedInbox Supabase query error:', err);
    }
  }

  return localList
    .map(parseItemReplies)
    .filter((i) => !targetRole || i.target_role === targetRole || i.priority === 'HIGH_PRIORITY')
    .sort((a, b) => {
      if (a.priority === 'HIGH_PRIORITY' && b.priority !== 'HIGH_PRIORITY') return -1;
      if (b.priority === 'HIGH_PRIORITY' && a.priority !== 'HIGH_PRIORITY') return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
}

export async function addSharedInboxMessage(
  data: Omit<SharedInboxItem, 'id' | 'created_at'>
): Promise<SharedInboxItem> {
  const generatedId = randomUUID();
  const newItem: SharedInboxItem = {
    ...data,
    id: generatedId,
    replies: data.replies || [],
    created_at: new Date().toISOString(),
  };

  const localList = getLocalInbox();
  localList.unshift(newItem);
  saveLocalInbox(localList);

  if (isSupabaseConfigured()) {
    try {
      const sanitizedPatientId =
        data.patient_id && data.patient_id.length > 25
          ? data.patient_id
          : 'ba9bdbaf-f1b0-43e9-bbbb-9689d48f7bc0';

      const payload: any = {
        id: generatedId,
        patient_id: sanitizedPatientId,
        user_message: data.message,
        ai_response: data.replies && data.replies.length > 0 ? JSON.stringify(data.replies) : null,
        priority: data.priority === 'HIGH_PRIORITY' ? 'HIGH_PRIORITY' : 'NORMAL',
        status: data.is_resolved ? 'resolved' : 'open',
        assigned_role: (data.target_role === 'apoteker' ? 'pharmacist' : 'admin') as 'admin' | 'pharmacist',
      };

      const { data: inserted, error } = await supabaseAdmin
        .from('shared_inbox')
        .insert(payload)
        .select()
        .single();
      if (error) {
        console.error('addSharedInboxMessage Supabase insert error:', error);
      }
    } catch (err) {
      console.error('addSharedInboxMessage Supabase error:', err);
    }
  }

  return newItem;
}

export async function replyToSharedInbox(
  id: string,
  senderRole: 'admin' | 'apoteker' | 'pasien',
  senderName: string,
  replyText: string
): Promise<SharedInboxItem | null> {
  const localList = getLocalInbox();
  const idx = localList.findIndex((i) => i.id === id);
  let item: SharedInboxItem;

  if (idx !== -1) {
    item = localList[idx];
  } else {
    item = {
      id,
      patient_id: 'ba9bdbaf-f1b0-43e9-bbbb-9689d48f7bc0',
      patient_name: 'Pasien',
      sender_name: 'Pasien',
      message: 'Konsultasi Pasien',
      category: 'MEDIS',
      priority: 'HIGH_PRIORITY',
      target_role: senderRole === 'apoteker' ? 'apoteker' : 'admin',
      is_resolved: false,
      replies: [],
      created_at: new Date().toISOString(),
    };
    localList.unshift(item);
  }

  if (!Array.isArray(item.replies)) {
    item.replies = [];
  }
  if (item.resolution_notes) {
    try {
      if (item.resolution_notes.trim().startsWith('[')) {
        item.replies = JSON.parse(item.resolution_notes);
      } else {
        item.replies.push({
          id: 'legacy-reply',
          sender_role: item.target_role || 'apoteker',
          sender_name: item.resolved_by || 'Tenaga Medis',
          message: item.resolution_notes,
          created_at: item.created_at,
        });
      }
    } catch {}
  }

  const newReply: InboxReply = {
    id: randomUUID(),
    sender_role: senderRole,
    sender_name: senderName,
    message: replyText,
    created_at: new Date().toISOString(),
  };

  if (!item.replies) {
    item.replies = [];
  }
  item.replies.push(newReply);
  item.updated_at = newReply.created_at;
  item.is_resolved = false;
  item.resolution_notes = JSON.stringify(item.replies);

  if (idx !== -1) {
    localList[idx] = item;
  }
  saveLocalInbox(localList);

  // Sync langsung ke Supabase shared_inbox
  if (isSupabaseConfigured()) {
    try {
      await supabaseAdmin
        .from('shared_inbox')
        .update({
          ai_response: JSON.stringify(item.replies),
          status: 'open',
        })
        .eq('id', id);
    } catch (e) {
      console.error('replyToSharedInbox Supabase update error:', e);
    }
  }

  // Rekam balasan staf ke chat history pasien agar langsung tampil di layar chat pasien
  if (senderRole !== 'pasien') {
    savePatientChatMessage(item.patient_id, {
      id: newReply.id,
      sender: senderRole,
      sender_name: senderName,
      text: replyText,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      created_at: newReply.created_at,
    });
  }

  return item;
}

export async function resolveSharedInboxMessage(
  id: string,
  resolvedBy: string,
  notes?: string
): Promise<SharedInboxItem | null> {
  const localList = getLocalInbox();
  const idx = localList.findIndex((i) => i.id === id);
  let resolvedItem: SharedInboxItem | null = null;
  if (idx !== -1) {
    localList[idx].is_resolved = true;
    localList[idx].resolved_by = resolvedBy;
    if (notes) {
      if (!Array.isArray(localList[idx].replies)) localList[idx].replies = [];
      localList[idx].replies!.push({
        id: randomUUID(),
        sender_role: 'apoteker',
        sender_name: resolvedBy,
        message: notes,
        created_at: new Date().toISOString(),
      });
      localList[idx].resolution_notes = JSON.stringify(localList[idx].replies);
    }
    resolvedItem = localList[idx];
    saveLocalInbox(localList);
  }

  if (isSupabaseConfigured()) {
    try {
      await supabaseAdmin
        .from('shared_inbox')
        .update({
          ai_response: resolvedItem?.replies ? JSON.stringify(resolvedItem.replies) : notes,
          status: 'resolved',
        })
        .eq('id', id);
    } catch (e) {
      console.error('resolveSharedInboxMessage Supabase error:', e);
    }
  }

  // Tambahkan catatan penutupan ke riwayat chat pasien
  if (resolvedItem) {
    savePatientChatMessage(resolvedItem.patient_id, {
      id: randomUUID(),
      sender: 'system',
      sender_name: 'Sistem Informasi Klinik Sehat Bersama',
      text: `Sesi konsultasi telah diselesaikan oleh ${resolvedBy}.${notes ? ` Instruksi akhir: "${notes}"` : ''}`,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      created_at: new Date().toISOString(),
    });
  }

  return resolvedItem;
}

// ==============================================================================
// MANAJEMEN RIWAYAT CHAT PASIEN (PERSISTENT SECARA LOKAL & RECOVERY LENGKAP)
// ==============================================================================

function getChatHistoryStore(): Record<string, ChatMessage[]> {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_chat_history.json');
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {}
  return {};
}

function saveChatHistoryStore(store: Record<string, ChatMessage[]>): void {
  try {
    const filePath = path.join(process.cwd(), 'lib', 'local_chat_history.json');
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving local_chat_history.json:', e);
  }
}

export function getPatientChatHistory(patientId: string): ChatMessage[] {
  const store = getChatHistoryStore();
  const list = store[patientId] || [];

  // Jika riwayat masih kosong, sediakan pesan sambutan awal
  if (list.length === 0) {
    const defaultWelcome: ChatMessage = {
      id: 'welcome-msg',
      sender: 'ai',
      sender_name: 'AI Clinical Assistant',
      text: 'Halo! Saya AI Clinical Assistant Klinik Sehat Bersama. Saya siap menjawab pertanyaan seputar aturan minum obat aktif di Sandbox Anda, atau meneruskan pesan ke Tenaga Medis jika ada efek samping.',
      time: 'Baru saja',
      created_at: new Date().toISOString(),
    };
    list.push(defaultWelcome);
    store[patientId] = list;
    saveChatHistoryStore(store);
  }

  return list;
}

export function savePatientChatMessage(patientId: string, message: ChatMessage): void {
  const store = getChatHistoryStore();
  if (!store[patientId]) store[patientId] = [];

  // Hindari duplikasi ID
  const existingIdx = store[patientId].findIndex((m) => m.id === message.id);
  if (existingIdx !== -1) {
    store[patientId][existingIdx] = message;
  } else {
    store[patientId].push(message);
  }

  saveChatHistoryStore(store);
}
