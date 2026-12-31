import { NextRequest, NextResponse } from 'next/server'
import { validateEmail } from '@/lib/security'
import { dbConfigured } from '@/lib/env'
import { createUser, findUserByEmail, toPublicUser } from '@/lib/accounts'
import { createSession, destroyAllSessions } from '@/lib/authSession'
import { verifyOtpHash, OTP_MAX_ATTEMPTS } from '@/lib/otp'
import { rateLimit, RATE_RULES, rateLimitHeaders, hashKey } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  const emailResult = validateEmail(body.email)
  const purpose = body.purpose === 'signup' || body.purpose === 'login' ? body.purpose : null
  const code = typeof body.code === 'string' ? body.code.trim() : ''
  if (!emailResult.valid || !purpose || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Enter your email and the six-digit code.' }, { status: 400 })
  }
  const email = emailResult.value as string
  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`verify-otp-ip:${ip}`, RATE_RULES.otpVerify, { failClosed: true })
  const emailLimit = await rateLimit(`verify-otp-email:${hashKey(`${purpose}:${email}`)}`, RATE_RULES.otpVerify, { failClosed: true })
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : emailLimit
    return NextResponse.json({ error: 'Too many code attempts. Request a new code later.' }, { status: 429, headers: rateLimitHeaders(limit) })
  }

  try {
    const { db } = await import('@/lib/db')
    const now = new Date()
    const challenge = await db.otpChallenge.findFirst({
      where: { email, purpose, usedAt: null, expiresAt: { gt: now }, attemptCount: { lt: OTP_MAX_ATTEMPTS } },
      orderBy: { createdAt: 'desc' },
    })
    if (!challenge) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })

    if (!verifyOtpHash(email, purpose, code, challenge.codeHash)) {
      await db.otpChallenge.updateMany({
        where: { id: challenge.id, usedAt: null, attemptCount: { lt: OTP_MAX_ATTEMPTS } },
        data: { attemptCount: { increment: 1 } },
      })
      return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
    }

    const claimed = await db.otpChallenge.updateMany({
      where: { id: challenge.id, usedAt: null, expiresAt: { gt: now }, attemptCount: { lt: OTP_MAX_ATTEMPTS } },
      data: { usedAt: now, codeHash: 'used', name: null, passwordHash: null },
    })
    if (claimed.count !== 1) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })

    let user
    if (purpose === 'signup') {
      if (!challenge.name || !challenge.passwordHash) return NextResponse.json({ error: 'Sign-up request is incomplete. Start again.' }, { status: 400 })
      user = await createUser({ email, name: challenge.name, passwordHash: challenge.passwordHash, emailVerified: true })
      if (!user) return NextResponse.json({ error: 'This email cannot be used. Try logging in instead.' }, { status: 409 })
    } else {
      user = await findUserByEmail(email)
      if (!user) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
      if (!user.emailVerified) {
        await db.user.update({ where: { id: user.id }, data: { emailVerified: true, emailVerifiedAt: now } })
        user = await findUserByEmail(email)
        if (!user) return NextResponse.json({ error: 'Could not finish sign-in. Try again.' }, { status: 500 })
      }
    }

    await destroyAllSessions(user.id)
    const session = await createSession(user.id, { ip, userAgent: request.headers.get('user-agent') || '' })
    const response = NextResponse.json({ user: toPublicUser(user) }, { status: purpose === 'signup' ? 201 : 200 })
    response.headers.append('Set-Cookie', session.cookie)
    return response
  } catch (error) {
    console.error('OTP verification failed:', error instanceof Error ? error.message : 'unknown')
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'This email cannot be used. Try logging in instead.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Could not verify the code. Try again shortly.' }, { status: 500 })
  }
}
