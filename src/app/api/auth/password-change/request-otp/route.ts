import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'
import { dbConfigured } from '@/lib/env'
import { hashPassword, verifyPassword } from '@/lib/accounts'
import { sendEmailOtp } from '@/lib/email'
import { createOtpCode, hashOtp, OTP_TTL_MS } from '@/lib/otp'
import { rateLimit, rateLimitHeaders, RATE_RULES, hashKey } from '@/lib/rateLimit'
import { clientIp, requireUser } from '@/lib/requestIdentity'
import { validatePassword } from '@/lib/security'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  const auth = await requireUser(request)
  if (!auth.ok) return auth.response

  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPasswordResult = validatePassword(body.newPassword)
  if (!currentPassword || !newPasswordResult.valid) {
    return NextResponse.json({ error: newPasswordResult.errors?.[0] || 'Enter your current password.' }, { status: 400 })
  }

  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`password-change-ip:${ip}`, RATE_RULES.otpRequest, { failClosed: true })
  const userLimit = await rateLimit(`password-change-user:${hashKey(auth.user.id)}`, RATE_RULES.otpRequest, { failClosed: true })
  if (!ipLimit.allowed || !userLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : userLimit
    return NextResponse.json({ error: 'Too many password-change requests. Wait a few minutes and try again.' }, { status: 429, headers: rateLimitHeaders(limit) })
  }

  if (!(process.env.RESEND_API_KEY || '').trim() || !(process.env.EMAIL_FROM || '').trim()) {
    return NextResponse.json({ error: 'Email verification is not configured yet. Please contact support.' }, { status: 503 })
  }

  try {
    const { db } = await import('@/lib/db')
    const user = await db.user.findUnique({ where: { id: auth.user.id }, select: { id: true, email: true, password: true, emailVerified: true } })
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 })
    if (!user.emailVerified) return NextResponse.json({ error: 'Verify your email before changing your password.' }, { status: 403 })
    const correctPassword = await verifyPassword(currentPassword, user.password)
    if (!correctPassword) return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 })

    const code = createOtpCode()
    const passwordHash = await hashPassword(newPasswordResult.value as string)
    const challenge = await db.otpChallenge.create({
      data: {
        email: user.email,
        userId: user.id,
        purpose: 'password-change',
        codeHash: hashOtp(user.email, 'password-change', code),
        passwordHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    })

    const sent = await sendEmailOtp(user.email, code, 'password-change')
    if (!sent.success) {
      await db.otpChallenge.deleteMany({ where: { id: challenge.id } }).catch(() => {})
      return NextResponse.json({ error: 'Could not send the code. Try again later.' }, { status: 503 })
    }
    await db.otpChallenge.deleteMany({ where: { userId: user.id, purpose: 'password-change', usedAt: null, id: { not: challenge.id } } }).catch(() => {})
    return NextResponse.json({ message: `A confirmation code was sent to ${user.email}.` }, { status: 202 })
  } catch (error) {
    console.error('Password-change OTP request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not start the password change. Try again shortly.' }, { status: 500 })
  }
}
