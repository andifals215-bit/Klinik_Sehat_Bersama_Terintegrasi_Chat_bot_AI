import { NextResponse } from 'next/server';
import { getProfileByUsername, createPatientProfile } from '@/lib/db';
import { hashPassword, signJwt } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password, fullName, phone, nik, allergies } = body;

    // Validasi Kolom Wajib
    if (!username || !password || !fullName || !nik || !phone) {
      return NextResponse.json(
        { error: 'Seluruh data wajib (Nama Lengkap, NIK, No. Telepon, Username, & Password) harus diisi.' },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      return NextResponse.json(
        { error: 'Username minimal harus 3 karakter.' },
        { status: 400 }
      );
    }

    if (password.length < 5) {
      return NextResponse.json(
        { error: 'Kata sandi minimal harus 5 karakter.' },
        { status: 400 }
      );
    }

    // Cek ketersediaan username
    const existing = await getProfileByUsername(cleanUsername);
    if (existing) {
      return NextResponse.json(
        { error: `Username "${cleanUsername}" sudah digunakan. Silakan pilih username lain.` },
        { status: 409 }
      );
    }

    // Hash kata sandi menggunakan bcrypt
    const passwordHash = hashPassword(password);

    // Daftarkan pasien baru (ROLE TERKUNCI KHUSUS 'pasien')
    const newPatient = await createPatientProfile({
      username: cleanUsername,
      password_hash: passwordHash,
      full_name: fullName.trim(),
      phone: phone.trim(),
      nik: nik.trim(),
      allergies: allergies ? allergies.trim() : 'Tidak ada catatan alergi',
    });

    // Otomatis terbitkan sesi login pasien (JWT Cookie)
    const token = await signJwt({
      userId: newPatient.id,
      username: newPatient.username,
      role: 'pasien',
      fullName: newPatient.full_name,
      phone: newPatient.phone,
      nik: newPatient.nik,
      allergies: newPatient.allergies,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Akun pasien berhasil didaftarkan.',
      redirectUrl: '/pasien',
      user: {
        id: newPatient.id,
        username: newPatient.username,
        role: newPatient.role,
        fullName: newPatient.full_name,
      },
    });

    response.cookies.set({
      name: 'klinik_session',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 hari
    });

    return response;
  } catch (error: any) {
    console.error('Registration Error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat mendaftarkan akun pasien.' },
      { status: 500 }
    );
  }
}

