import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { dbConfigured } from '@/lib/env'
import { sendEmailOtp } from '@/lib/email'
import { verifyCsrf } from '@/lib/csrf'
import { validateEmail } from '@/lib/security'
import { createOtpCode, hashOtp, OTP_TTL_MS } from '@/lib/otp'
import { rateLimit, rateLimitHeaders, hashKey } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'

export const runtime = 'nodejs'

const RESET_REQUEST_LIMIT = { limit: 3, windowMs: 15 * 60_000 }
const GENERIC_MESSAGE = 'If an account exists with this email, a password-reset code has been sent.'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })
  if (!(process.env.RESEND_API_KEY || '').trim() || !(process.env.EMAIL_FROM || '').trim()) {
    return NextResponse.json({ error: 'Email verification is not configured yet.' }, { status: 503 })
  }

  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  const emailResult = validateEmail(body.email)
  if (!emailResult.valid) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  const email = emailResult.value as string
  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`password-reset-ip:${ip}`, RESET_REQUEST_LIMIT, { failClosed: true })
  const emailLimit = await rateLimit(`password-reset-email:${hashKey(email)}`, RESET_REQUEST_LIMIT, { failClosed: true })
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : emailLimit
    return NextResponse.json({ error: 'Too many reset requests. Please wait and try again.' }, { status: 429, headers: rateLimitHeaders(limit) })
  }

  try {
    const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true } })
    if (!user) return NextResponse.json({ success: true, message: GENERIC_MESSAGE }, { status: 202 })

    const code = createOtpCode()
    const challenge = await db.otpChallenge.create({
      data: {
        email: user.email,
        userId: user.id,
        purpose: 'password-reset',
        codeHash: hashOtp(user.email, 'password-reset', code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    })
    const sent = await sendEmailOtp(user.email, code, 'password-reset')
    if (!sent.success) {
      await db.otpChallenge.deleteMany({ where: { id: challenge.id } }).catch(() => {})
      return NextResponse.json({ error: 'Could not send the reset code. Try again later.' }, { status: 503 })
    }
    await db.otpChallenge.deleteMany({ where: { userId: user.id, purpose: 'password-reset', usedAt: null, id: { not: challenge.id } } }).catch(() => {})
    return NextResponse.json({ success: true, message: GENERIC_MESSAGE }, { status: 202 })
  } catch (error) {
    console.error('Password-reset OTP request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not process the request. Please try again later.' }, { status: 500 })
  }
}
