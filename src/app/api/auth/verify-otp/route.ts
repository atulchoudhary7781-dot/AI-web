import { NextRequest, NextResponse } from 'next/server'
import { validateEmail, validatePassword } from '@/lib/security'
import { dbConfigured } from '@/lib/env'
import { createUser, findUserByEmail, hashPassword, toPublicUser } from '@/lib/accounts'
import { createSession, destroyAllSessions, getSessionUser, invalidateUserSessionCache } from '@/lib/authSession'
import { verifyOtpHash, OTP_MAX_ATTEMPTS, type OtpPurpose } from '@/lib/otp'
import { rateLimit, RATE_RULES, rateLimitHeaders, hashKey } from '@/lib/rateLimit'
import { clientIp } from '@/lib/requestIdentity'
import { verifyCsrf } from '@/lib/csrf'

export const runtime = 'nodejs'

const OTP_PURPOSES = new Set<OtpPurpose>(['signup', 'login', 'password-change', 'password-reset', 'email-verification'])

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  const emailResult = validateEmail(body.email)
  const purpose = OTP_PURPOSES.has(body.purpose) ? body.purpose as OtpPurpose : null
  const code = typeof body.code === 'string' ? body.code.trim() : ''
  const resetPasswordResult = purpose === 'password-reset' ? validatePassword(body.newPassword) : null
  if (purpose === 'password-reset' && !resetPasswordResult?.valid) {
    return NextResponse.json({ error: resetPasswordResult?.errors?.[0] || 'Enter a valid new password.' }, { status: 400 })
  }
  if (!emailResult.valid || !purpose || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: 'Enter your email and the six-digit code.' }, { status: 400 })
  }

  const email = emailResult.value as string
  const isAccountAction = purpose === 'password-change' || purpose === 'email-verification'
  const actingUser = isAccountAction ? await getSessionUser(request.headers.get('cookie')) : null
  if (isAccountAction && (!actingUser || actingUser.email !== email)) {
    return NextResponse.json({ error: 'Please sign in again before completing this request.' }, { status: 401 })
  }

  const ip = clientIp(request) || 'unknown'
  const ipLimit = await rateLimit(`verify-otp-ip:${ip}`, RATE_RULES.otpVerify, { failClosed: true })
  const emailLimit = await rateLimit(`verify-otp-email:${hashKey(`${purpose}:${email}`)}`, RATE_RULES.otpVerify, { failClosed: true })
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const limit = !ipLimit.allowed ? ipLimit : emailLimit
    return NextResponse.json({ error: 'Too many code attempts. Request a new one later.' }, { status: 429, headers: rateLimitHeaders(limit) })
  }

  try {
    const { db } = await import('@/lib/db')
    const now = new Date()
    const where: any = { email, purpose, usedAt: null, expiresAt: { gt: now }, attemptCount: { lt: OTP_MAX_ATTEMPTS } }
    if (actingUser) where.userId = actingUser.id
    const challenge = await db.otpChallenge.findFirst({ where, orderBy: { createdAt: 'desc' } })
    if (!challenge) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })

    if (!verifyOtpHash(email, purpose, code, challenge.codeHash)) {
      await db.otpChallenge.updateMany({
        where: { id: challenge.id, usedAt: null, attemptCount: { lt: OTP_MAX_ATTEMPTS } },
        data: { attemptCount: { increment: 1 } },
      })
      return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
    }

    const passwordResetHash = purpose === 'password-reset'
      ? await hashPassword(resetPasswordResult!.value as string)
      : null
    const claimed = await db.otpChallenge.updateMany({
      where: { id: challenge.id, usedAt: null, expiresAt: { gt: now }, attemptCount: { lt: OTP_MAX_ATTEMPTS } },
      data: { usedAt: now, codeHash: 'used', name: null, passwordHash: null },
    })
    if (claimed.count !== 1) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })

    if (purpose === 'signup') {
      if (!challenge.name || !challenge.passwordHash) return NextResponse.json({ error: 'Sign-up request is incomplete. Start again.' }, { status: 400 })
      const user = await createUser({ email, name: challenge.name, passwordHash: challenge.passwordHash, emailVerified: true })
      if (!user) return NextResponse.json({ error: 'This email cannot be used. Try logging in instead.' }, { status: 409 })
      const session = await createSession(user.id, { ip, userAgent: request.headers.get('user-agent') || '' })
      const response = NextResponse.json({ user: toPublicUser(user) }, { status: 201 })
      response.headers.append('Set-Cookie', session.cookie)
      return response
    }

    if (purpose === 'password-reset') {
      if (!challenge.userId || !passwordResetHash) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
      const resetUser = await db.user.findUnique({ where: { id: challenge.userId }, select: { id: true, email: true } })
      if (!resetUser || resetUser.email !== email) return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
      await db.user.update({ where: { id: resetUser.id }, data: { password: passwordResetHash } })
      await db.passwordReset.deleteMany({ where: { userId: resetUser.id } })
      await destroyAllSessions(resetUser.id)
      return NextResponse.json({ success: true, passwordReset: true, message: 'Password reset successfully. Sign in with the new password and email code.' })
    }

    if (purpose === 'login') {
      const user = await findUserByEmail(email)
      if (!user || !challenge.userId || challenge.userId !== user.id) {
        return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
      }
      let verifiedUser = user
      if (!user.emailVerified) {
        await db.user.update({ where: { id: user.id }, data: { emailVerified: true, emailVerifiedAt: now } })
        const refreshed = await findUserByEmail(email)
        if (!refreshed) return NextResponse.json({ error: 'Could not finish sign-in. Try again.' }, { status: 500 })
        verifiedUser = refreshed
      }
      await destroyAllSessions(user.id)
      const session = await createSession(user.id, { ip, userAgent: request.headers.get('user-agent') || '' })
      const response = NextResponse.json({ user: toPublicUser(verifiedUser) })
      response.headers.append('Set-Cookie', session.cookie)
      return response
    }

    if (!actingUser || challenge.userId !== actingUser.id) {
      return NextResponse.json({ error: 'Code is invalid or expired. Request a new one.' }, { status: 400 })
    }

    if (purpose === 'password-change') {
      if (!challenge.passwordHash) return NextResponse.json({ error: 'Password-change request expired. Start again.' }, { status: 400 })
      await db.user.update({ where: { id: actingUser.id }, data: { password: challenge.passwordHash } })
      await destroyAllSessions(actingUser.id)
      const session = await createSession(actingUser.id, { ip, userAgent: request.headers.get('user-agent') || '' })
      const response = NextResponse.json({ success: true, passwordChanged: true, message: 'Password changed successfully.' })
      response.headers.append('Set-Cookie', session.cookie)
      return response
    }

    if (purpose === 'email-verification') {
      await db.user.update({ where: { id: actingUser.id }, data: { emailVerified: true, emailVerifiedAt: now } })
      invalidateUserSessionCache(actingUser.id)
      return NextResponse.json({ success: true, emailVerified: true, message: 'Email verified successfully.' })
    }

    return NextResponse.json({ error: 'Unsupported verification request.' }, { status: 400 })
  } catch (error) {
    console.error('OTP verification failed:', error instanceof Error ? error.message : 'unknown')
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'This email cannot be used. Try logging in instead.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Could not verify the code. Try again shortly.' }, { status: 500 })
  }
}
