import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, clearSessionCookieHeader, destroySession } from '@/lib/authSession'
import { dbConfigured } from '@/lib/env'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// GET /api/auth/me — session se current user
export async function GET(request: NextRequest) {
  if (!dbConfigured()) {
    return NextResponse.json({ user: null, accountsEnabled: false })
  }
  const user = await getSessionUser(request.headers.get('cookie'))
  return NextResponse.json({ user, accountsEnabled: true }, { headers: { 'Cache-Control': 'no-store' } })
}

// POST /api/auth/logout — server session revoke + cookie clear
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  try {
    await destroySession(request.headers.get('cookie'))
  } catch {
    /* logout must always succeed */
  }
  const response = NextResponse.json({ ok: true })
  response.headers.append('Set-Cookie', clearSessionCookieHeader())
  return response
}
