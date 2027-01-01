import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// Retire legacy verification links; email ownership is now confirmed with an OTP.
export async function GET(request: NextRequest) {
  return NextResponse.redirect(new URL('/profile?verification=otp', request.url), 303)
}

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  return NextResponse.json({ error: 'Email verification now requires a one-time code. Request it from your signed-in profile.' }, { status: 410 })
}
