import { NextRequest, NextResponse } from 'next/server'
import { validateEmail } from '@/lib/security'
import { verifyCsrf } from '@/lib/csrf'
import { dbConfigured } from '@/lib/env'
import { findUserByEmail, verifyPassword } from '@/lib/accounts'
import { sendEmailOtp } from '@/lib/email'
import { createOtpCode, hashOtp, OTP_TTL_MS } from '@/lib/otp'
import { rateLimit, rateLimitHeaders, RATE_RULES, hashKey } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'

export const runtime = 'nodejs'

// Password is the first factor. A verified email OTP is required before a session is created.
export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  const ip = clientIp(request) || 'unknown'
  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })

  const emailResult = validateEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  const emailKey = emailResult.valid ? String(emailResult.value) : 'invalid'
  const ipLimit = await rateLimit(`login:ip:${ip}`, RATE_RULES.auth, { failClosed: true })
  const accountLimit = await rateLimit(`login:acct:${emailKey}`, { limit: 10, windowMs: 15 * 60_000 }, { failClosed: true })
  if (!ipLimit.allowed || !accountLimit.allowed) {
    return NextResponse.json({ error: 'Too many login attempts. Try again in a few minutes.' }, { status: 429, headers: rateLimitHeaders(!ipLimit.allowed ? ipLimit : accountLimit) })
  }
  if (!emailResult.valid || !password) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  const email = emailResult.value as string
  try {
    const user = await findUserByEmail(email)
    const valid = user ? await verifyPassword(password, user.password) : await verifyPassword(password, null)
    if (!user || !valid) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })

    if (!(process.env.RESEND_API_KEY || '').trim() || !(process.env.EMAIL_FROM || '').trim()) {
      return NextResponse.json({ error: 'Email verification is not configured yet. Please contact support.' }, { status: 503 })
    }

    const otpIpLimit = await rateLimit(`login-otp-ip:${ip}`, RATE_RULES.otpRequest, { failClosed: true })
    const otpEmailLimit = await rateLimit(`login-otp-email:${hashKey(email)}`, RATE_RULES.otpRequest, { failClosed: true })
    if (!otpIpLimit.allowed || !otpEmailLimit.allowed) {
      const limit = !otpIpLimit.allowed ? otpIpLimit : otpEmailLimit
      return NextResponse.json({ error: 'Too many code requests. Wait a few minutes and try again.' }, { status: 429, headers: rateLimitHeaders(limit) })
    }

    const { db } = await import('@/lib/db')
    const code = createOtpCode()
    const challenge = await db.otpChallenge.create({
      data: {
        email,
        userId: user.id,
        purpose: 'login',
        codeHash: hashOtp(email, 'login', code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    })
    const sent = await sendEmailOtp(email, code, 'login')
    if (!sent.success) {
      await db.otpChallenge.deleteMany({ where: { id: challenge.id } }).catch(() => {})
      return NextResponse.json({ error: 'Could not send the sign-in code. Try again later.' }, { status: 503 })
    }

    await db.otpChallenge.deleteMany({ where: { email, purpose: 'login', usedAt: null, id: { not: challenge.id } } }).catch(() => {})
    return NextResponse.json({
      otpRequired: true,
      email,
      message: 'Password accepted. A one-time code was sent to your email; enter it to finish signing in.',
    }, { status: 202 })
  } catch (error) {
    console.error('Login request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not complete sign-in. Try again.' }, { status: 500 })
  }
}
