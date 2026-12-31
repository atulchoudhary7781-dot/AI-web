import { NextResponse } from 'next/server'
import { issueCsrfToken } from '@/lib/csrf'

export const runtime = 'nodejs'

// GET /api/auth/csrf — double-submit token issue
export async function GET() {
  const { token, cookie } = issueCsrfToken()
  const response = NextResponse.json({ token })
  response.headers.append('Set-Cookie', cookie)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
