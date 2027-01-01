import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// A login OTP is issued only after the password has been verified in /api/auth/login.
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  return NextResponse.json({ error: 'Enter your password first to request a sign-in code.' }, { status: 410 })
}
