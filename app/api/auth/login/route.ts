import { NextResponse } from 'next/server';
import { getProfileByUsername } from '@/lib/db';
import { comparePassword, signJwt } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Username dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const profile = await getProfileByUsername(username.trim());
    if (!profile) {
      return NextResponse.json(
        { error: 'Kredensial tidak valid. Silakan periksa kembali username dan password Anda.' },
        { status: 401 }
      );
    }

    const isMatch = comparePassword(password, profile.password_hash);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Kredensial tidak valid. Silakan periksa kembali username dan password Anda.' },
        { status: 401 }
      );
    }

    const token = await signJwt({
      userId: profile.id,
      username: profile.username,
      role: profile.role,
      fullName: profile.full_name,
      phone: profile.phone,
      nik: profile.nik,
      allergies: profile.allergies,
    });

    const rolePaths: Record<string, string> = {
      pasien: '/pasien',
      admin: '/admin',
      dokter: '/dokter',
      apoteker: '/apoteker',
    };

    const response = NextResponse.json({
      success: true,
      user: {
        id: profile.id,
        username: profile.username,
        role: profile.role,
        fullName: profile.full_name,
        phone: profile.phone,
        nik: profile.nik,
      },
      redirectUrl: rolePaths[profile.role] || '/login',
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
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat proses masuk.' },
      { status: 500 }
    );
  }
}

