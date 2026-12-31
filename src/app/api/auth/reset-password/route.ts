import { createHash } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { dbConfigured } from '@/lib/env'
import { hashPassword } from '@/lib/accounts'
import { verifyCsrf } from '@/lib/csrf'
import { validatePassword } from '@/lib/security'

export const runtime = 'nodejs'

function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function POST(request: NextRequest) {
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response
  if (!dbConfigured()) return NextResponse.json({ error: 'Accounts are not enabled on this deployment yet.' }, { status: 503 })

  let body: any
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })

  const token = typeof body.token === 'string' ? body.token : ''
  const passwordResult = validatePassword(body.newPassword)
  if (token.length < 32 || token.length > 128 || !passwordResult.valid) {
    return NextResponse.json({ error: passwordResult.errors?.[0] || 'Reset link is invalid or expired.' }, { status: 400 })
  }

  try {
    const newPasswordHash = await hashPassword(passwordResult.value as string)
    const digest = tokenDigest(token)
    const now = new Date()
    const outcome = await db.$transaction(async (tx: any) => {
      const reset = await tx.passwordReset.findUnique({ where: { token: digest } })
        || await tx.passwordReset.findUnique({ where: { token } }) // one-hour grace for links issued before hash-at-rest
      if (!reset) return 'invalid'
      if (reset.usedAt) return 'used'
      if (reset.expiresAt <= now) return 'expired'

      const claimed = await tx.passwordReset.updateMany({
        where: { id: reset.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      })
      if (claimed.count !== 1) return 'used'

      await tx.user.update({ where: { id: reset.userId }, data: { password: newPasswordHash } })
      await tx.passwordReset.deleteMany({ where: { userId: reset.userId, id: { not: reset.id } } })
      await tx.session.deleteMany({ where: { userId: reset.userId } })
      return 'success'
    })

    if (outcome === 'expired') return NextResponse.json({ error: 'Reset link expired. Request a new one.' }, { status: 410 })
    if (outcome !== 'success') return NextResponse.json({ error: 'Reset link is invalid or already used.' }, { status: 400 })
    return NextResponse.json({ success: true, message: 'Password reset. Please sign in with your new password.' })
  } catch (error) {
    console.error('Password reset failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Could not reset the password. Please try again.' }, { status: 500 })
  }
}

// GET /api/auth/reset-password?token=... — validate link without exposing account details.
export async function GET(request: NextRequest) {
  if (!dbConfigured()) return NextResponse.json({ valid: false, error: 'Accounts are not enabled.' }, { status: 503 })
  const token = request.nextUrl.searchParams.get('token') || ''
  if (token.length < 32 || token.length > 128) {
    return NextResponse.json({ valid: false, error: 'Reset link is invalid.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }
  try {
    const reset = await db.passwordReset.findUnique({ where: { token: tokenDigest(token) }, select: { expiresAt: true, usedAt: true } })
      || await db.passwordReset.findUnique({ where: { token }, select: { expiresAt: true, usedAt: true } })
    if (!reset || reset.usedAt) {
      return NextResponse.json({ valid: false, error: 'Reset link is invalid or already used.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
    }
    if (reset.expiresAt <= new Date()) {
      return NextResponse.json({ valid: false, error: 'Reset link expired. Request a new one.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } })
    }
    return NextResponse.json({ valid: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Reset link validation failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ valid: false, error: 'Could not validate the reset link.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
