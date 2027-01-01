import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// Legacy token links are retired. Password recovery now uses an emailed OTP.
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  return NextResponse.json({ error: 'Password reset now uses an email code. Start from the forgot-password page.' }, { status: 410 })
}

export async function GET(_request: NextRequest) {
  return NextResponse.json(
    { valid: false, error: 'Password reset links are retired. Use the email-code recovery flow.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } },
  )
}
