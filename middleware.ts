import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'klinik_sehat_bersama_secure_jwt_secret_key_2026_super_safe'
);

const ROLE_PATHS: Record<string, string> = {
  pasien: '/pasien',
  admin: '/admin',
  dokter: '/dokter',
  apoteker: '/apoteker',
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Izinkan static assets dan api non-auth tertentu
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth/login') ||
    pathname.startsWith('/api/auth/register') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('klinik_session')?.value;
  let userPayload: any = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      userPayload = payload;
    } catch {
      // Invalid/expired token
    }
  }

  // Jika belum login dan mencoba mengakses halaman dashboard
  const isDashboardRoute =
    pathname.startsWith('/pasien') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dokter') ||
    pathname.startsWith('/apoteker');

  if (isDashboardRoute && !userPayload) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Jika sudah login dan membuka halaman root, login, atau register
  if (userPayload && (pathname === '/' || pathname === '/login' || pathname === '/register')) {
    const target = ROLE_PATHS[userPayload.role] || '/login';
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Proteksi hak akses role khusus (Strict Role-Based Access Control)
  if (userPayload) {
    const role = userPayload.role;
    if (pathname.startsWith('/pasien') && role !== 'pasien') {
      return NextResponse.redirect(new URL(ROLE_PATHS[role] || '/login', request.url));
    }
    if (pathname.startsWith('/admin') && role !== 'admin') {
      return NextResponse.redirect(new URL(ROLE_PATHS[role] || '/login', request.url));
    }
    if (pathname.startsWith('/dokter') && role !== 'dokter') {
      return NextResponse.redirect(new URL(ROLE_PATHS[role] || '/login', request.url));
    }
    if (pathname.startsWith('/apoteker') && role !== 'apoteker') {
      return NextResponse.redirect(new URL(ROLE_PATHS[role] || '/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/register', '/pasien/:path*', '/admin/:path*', '/dokter/:path*', '/apoteker/:path*'],
};
