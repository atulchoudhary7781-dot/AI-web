import { NextRequest, NextResponse } from 'next/server'
import { validateEmail, validatePassword, validateName } from '@/lib/security'
import { dbConfigured } from '@/lib/env'
import { findUserByEmail, createUser, hashPassword, toPublicUser } from '@/lib/accounts'
import { createSession } from '@/lib/authSession'
import { rateLimit, rateLimitHeaders, RATE_RULES } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

// POST /api/auth/signup
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  const ip = clientIp(request)
  const rl = await rateLimit(`signup:${ip}`, RATE_RULES.auth, { failClosed: true })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please try again in a minute.' },
      { status: 429, headers: rateLimitHeaders(rl) },
    )
  }

  if (!dbConfigured()) {
    return NextResponse.json(
      { error: 'Accounts are not enabled on this deployment yet.' },
      { status: 503 },
    )
  }

  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const emailResult = validateEmail(body.email)
  if (!emailResult.valid) {
    return NextResponse.json({ error: emailResult.errors?.[0] }, { status: 400 })
  }
  const passwordResult = validatePassword(body.password)
  if (!passwordResult.valid) {
    return NextResponse.json({ error: passwordResult.errors?.[0] }, { status: 400 })
  }
  const nameResult = validateName(body.name)
  if (!nameResult.valid) {
    return NextResponse.json({ error: nameResult.errors?.[0] }, { status: 400 })
  }

  const email = emailResult.value as string

  try {
    const existing = await findUserByEmail(email)
    if (existing) {
      // Enumeration se bachne ke liye generic message + same status shape.
      return NextResponse.json(
        { error: 'This email cannot be used. Try logging in instead.' },
        { status: 409 },
      )
    }

    const passwordHash = await hashPassword(passwordResult.value as string)
    const user = await createUser({ email, name: nameResult.value as string, passwordHash })
    if (!user) throw new Error('user-create-failed')

    const session = await createSession(user.id, {
      ip,
      userAgent: request.headers.get('user-agent') || '',
    })

    const response = NextResponse.json({ user: toPublicUser(user) }, { status: 201 })
    response.headers.append('Set-Cookie', session.cookie)
    return response
  } catch (error) {
    console.error('Signup error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Could not create the account. Try again.' }, { status: 500 })
  }
}
