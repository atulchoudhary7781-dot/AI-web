import { NextRequest, NextResponse } from 'next/server'
import { validateEmail, validateName, validatePassword } from '@/lib/security'
import { dbConfigured } from '@/lib/env'
import { findUserByEmail, hashPassword } from '@/lib/accounts'
import { sendEmailOtp } from '@/lib/email'
import { createOtpCode, hashOtp, OTP_TTL_MS } from '@/lib/otp'
import { rateLimit, RATE_RULES, rateLimitHeaders, hashKey } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  if (!dbConfigured()) {
    return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })
  }
  if (!(process.env.RESEND_API_KEY || '').trim() || !(process.env.EMAIL_FROM || '').trim()) {
    return NextResponse.json({ error: 'Email OTP is not configured yet. Add RESEND_API_KEY and EMAIL_FROM.' }, { status: 503 })
  }

  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  const emailResult = validateEmail(body.email)
  const nameResult = validateName(body.name)
  const passwordResult = validatePassword(body.password)
  if (!emailResult.valid) return NextResponse.json({ error: emailResult.errors?.[0] || 'Enter a valid email.' }, { status: 400 })
  if (!nameResult.valid) return NextResponse.json({ error: nameResult.errors?.[0] || 'Enter a valid name.' }, { status: 400 })
  if (!passwordResult.valid) return NextResponse.json({ error: passwordResult.errors?.[0] || 'Choose a valid password.' }, { status: 400 })

  const email = emailResult.value as string
  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`signup-otp-ip:${ip}`, RATE_RULES.otpRequest, { failClosed: true })
  const emailLimit = await rateLimit(`signup-otp-email:${hashKey(email)}`, RATE_RULES.otpRequest, { failClosed: true })
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : emailLimit
    return NextResponse.json({ error: 'Too many code requests. Wait a few minutes and try again.' }, {
      status: 429,
      headers: rateLimitHeaders(limit),
    })
  }

  // Keep the response the same whether the email already exists, to avoid account enumeration.
  if (await findUserByEmail(email)) {
    return NextResponse.json({ message: 'If this address can sign up, a code will be sent. Existing accounts should log in.' }, { status: 202 })
  }

  try {
    const { db } = await import('@/lib/db')
    const code = createOtpCode()
    const passwordHash = await hashPassword(passwordResult.value as string)
    await db.otpChallenge.deleteMany({ where: { email, purpose: 'signup', usedAt: null } })
    const challenge = await db.otpChallenge.create({
      data: {
        email,
        purpose: 'signup',
        codeHash: hashOtp(email, 'signup', code),
        name: nameResult.value as string,
        passwordHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    })

    const sent = await sendEmailOtp(email, code, 'signup')
    if (!sent.success) {
      await db.otpChallenge.deleteMany({ where: { id: challenge.id } }).catch(() => {})
      return NextResponse.json({ error: 'Could not send the code. Check the email sender setup and try again.' }, { status: 503 })
    }

    return NextResponse.json({ message: 'If this address can sign up, a verification code has been sent. Check your inbox and spam folder.' }, { status: 202 })
  } catch (error) {
    console.error('Signup OTP request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not send the code. Try again shortly.' }, { status: 500 })
  }
}
