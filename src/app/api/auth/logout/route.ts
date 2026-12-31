import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'
import { clearSessionCookieHeader, destroySession } from '@/lib/authSession'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  try {
    await destroySession(request.headers.get('cookie'))
  } catch {
    // Still clear the browser cookie so logout always completes client-side.
  }
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  response.headers.append('Set-Cookie', clearSessionCookieHeader())
  return response
}
