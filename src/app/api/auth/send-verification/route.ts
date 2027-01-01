import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// Legacy link-based verification is disabled; profile verification now uses a one-time code.
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  return NextResponse.json({ error: 'Email verification now uses a one-time code. Request it from your signed-in profile.' }, { status: 410 })
}
