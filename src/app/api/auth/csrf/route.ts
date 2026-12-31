import { NextResponse } from 'next/server'
import { issueCsrfToken } from '@/lib/csrf'

export const runtime = 'nodejs'

// GET /api/auth/csrf — double-submit token issue
export async function GET() {
  try {
    const { token, cookie } = issueCsrfToken()
    const response = NextResponse.json({ token })
    response.headers.append('Set-Cookie', cookie)
    response.headers.set('Cache-Control', 'no-store')
    return response
  } catch (error) {
    // Missing production secret ko blank 500 banne mat do; client ko actionable JSON do.
    console.error('CSRF setup unavailable:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json(
      { error: 'Authentication is not configured. Set SESSION_SECRET in the Vercel project environment.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
