import { NextRequest, NextResponse } from 'next/server'
import { validateEmail } from '@/lib/security'
import { verifyCsrf } from '@/lib/csrf'
import { dbConfigured } from '@/lib/env'
import { findUserByEmail, verifyPassword, toPublicUser } from '@/lib/accounts'
import { createSession, destroyAllSessions } from '@/lib/authSession'
import { rateLimit, rateLimitHeaders, RATE_RULES } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'

export const runtime = 'nodejs'

// POST /api/auth/login
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  const ip = clientIp(request)

  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const emailResult = validateEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''

  // Per-IP aur per-email dono limit — distributed guessing rokne ke liye.
  const emailKey = emailResult.valid ? String(emailResult.value) : 'invalid'
  const ipLimit = await rateLimit(`login:ip:${ip}`, RATE_RULES.auth, { failClosed: true })
  const accountLimit = await rateLimit(`login:acct:${emailKey}`, { limit: 10, windowMs: 15 * 60_000 }, {
    failClosed: true,
  })
  if (!ipLimit.allowed || !accountLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Try again in a few minutes.' },
      { status: 429, headers: rateLimitHeaders(ipLimit) },
    )
  }

  if (!emailResult.valid || password.length < 1) {
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 })
  }

  if (!dbConfigured()) {
    return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })
  }

  try {
    const user = await findUserByEmail(String(emailResult.value))
    const valid = user ? await verifyPassword(password, user.password) : await verifyPassword(password, null)

    if (!user || !valid) {
      // Same response for unknown email and wrong password.
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 })
    }

    // Login par purane sessions revoke (token fixation / stolen cookie).
    await destroyAllSessions(user.id)

    const session = await createSession(user.id, {
      ip,
      userAgent: request.headers.get('user-agent') || '',
    })

    const response = NextResponse.json({ user: toPublicUser(user) })
    response.headers.append('Set-Cookie', session.cookie)
    return response
  } catch (error) {
    console.error('Login error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Login failed. Try again.' }, { status: 500 })
  }
}
