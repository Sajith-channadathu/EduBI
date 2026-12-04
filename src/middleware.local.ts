// Hosted application only (Railway, Docker, VPS): the whole portal, its admin and its API routes sit behind one
// username and password (HTTP Basic authentication over HTTPS), set with EDUBI_SITE_USER / EDUBI_SITE_PASSWORD.
// This file exists only in the server build (pageExtensions 'local.ts'); the static Bluehost build is unaffected.
// The portal is one page with hash routes (#/admin), so the admin cannot be protected separately from the
// public pages without a redesign; protecting everything matches the cPanel password on the Bluehost test site.
// When EDUBI_SITE_PASSWORD is not set (the Windows laptop app, reachable only on 127.0.0.1) nothing changes.
import { NextResponse, type NextRequest } from 'next/server';

export const config = { matcher: '/:path*' };

const OPEN = new Set(['/api/ping']);

function safeEqual(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export function middleware(req: NextRequest) {
  const password = process.env.EDUBI_SITE_PASSWORD;
  if (!password || OPEN.has(req.nextUrl.pathname)) return NextResponse.next();
  const user = process.env.EDUBI_SITE_USER || 'edubi';
  const h = req.headers.get('authorization') ?? '';
  if (h.startsWith('Basic ')) {
    try {
      const [u, ...p] = atob(h.slice(6)).split(':');
      if (safeEqual(u, user) && safeEqual(p.join(':'), password)) return NextResponse.next();
    } catch { /* malformed header */ }
  }
  return new NextResponse('EduBI test portal: sign in required.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="EduBI", charset="UTF-8"', 'Cache-Control': 'no-store' } });
}
