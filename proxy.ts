import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { isDatabaseConfigured } from '@/lib/config'

const PUBLIC_PREFIXES = [
  '/login',
  '/join',
  '/privacy',
  '/api/auth',
  '/api/billing/webhook',
  '/api/cron',
  '/manifest',
  '/api/health',
  '/opengraph-image',
  '/twitter-image',
]

function isPublicPath(pathname: string): boolean {
  if (pathname === '/' || pathname === '/sw.js') return true
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true
  if (/\.(?:svg|png|jpg|jpeg|webp|ico|json|webmanifest|js|css|woff2?)$/i.test(pathname)) {
    return true
  }
  return false
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // If Neon DATABASE_URL is not configured yet, let the user explore local preview gracefully
  if (!isDatabaseConfigured()) {
    return NextResponse.next()
  }

  const sessionCookie = getSessionCookie(request)

  if (!sessionCookie && !isPublicPath(pathname)) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (sessionCookie && pathname === '/login') {
    const next = request.nextUrl.searchParams.get('next')
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/album'
    return NextResponse.redirect(new URL(safeNext, request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
