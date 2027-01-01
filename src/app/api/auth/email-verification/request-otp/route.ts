import { NextRequest, NextResponse } from 'next/server'
import { verifyCsrf } from '@/lib/csrf'
import { dbConfigured } from '@/lib/env'
import { sendEmailOtp } from '@/lib/email'
import { createOtpCode, hashOtp, OTP_TTL_MS } from '@/lib/otp'
import { rateLimit, rateLimitHeaders, RATE_RULES, hashKey } from '@/lib/rateLimit'
import { clientIp, requireUser } from '@/lib/requestIdentity'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  const auth = await requireUser(request)
  if (!auth.ok) return auth.response
  if (!(process.env.RESEND_API_KEY || '').trim() || !(process.env.EMAIL_FROM || '').trim()) {
    return NextResponse.json({ error: 'Email verification is not configured yet. Please contact support.' }, { status: 503 })
  }

  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`email-verify-ip:${ip}`, RATE_RULES.otpRequest, { failClosed: true })
  const userLimit = await rateLimit(`email-verify-user:${hashKey(auth.user.id)}`, RATE_RULES.otpRequest, { failClosed: true })
  if (!ipLimit.allowed || !userLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : userLimit
    return NextResponse.json({ error: 'Too many verification-code requests. Wait a few minutes and try again.' }, { status: 429, headers: rateLimitHeaders(limit) })
  }

  try {
    const { db } = await import('@/lib/db')
    const user = await db.user.findUnique({ where: { id: auth.user.id }, select: { id: true, email: true, emailVerified: true } })
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 404 })
    if (user.emailVerified) return NextResponse.json({ message: 'Your email is already verified.', alreadyVerified: true })

    const code = createOtpCode()
    const challenge = await db.otpChallenge.create({
      data: {
        email: user.email,
        userId: user.id,
        purpose: 'email-verification',
        codeHash: hashOtp(user.email, 'email-verification', code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    })
    const sent = await sendEmailOtp(user.email, code, 'email-verification')
    if (!sent.success) {
      await db.otpChallenge.deleteMany({ where: { id: challenge.id } }).catch(() => {})
      return NextResponse.json({ error: 'Could not send the code. Try again later.' }, { status: 503 })
    }
    await db.otpChallenge.deleteMany({ where: { userId: user.id, purpose: 'email-verification', usedAt: null, id: { not: challenge.id } } }).catch(() => {})
    return NextResponse.json({ message: `A verification code was sent to ${user.email}.` }, { status: 202 })
  } catch (error) {
    console.error('Email-verification OTP request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not start email verification. Try again shortly.' }, { status: 500 })
  }
}
