import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// Account creation must go through the email-OTP challenge flow.
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  return NextResponse.json(
    { error: 'Email verification is required. Please use the sign-up verification flow.' },
    { status: 410 },
  )
}
