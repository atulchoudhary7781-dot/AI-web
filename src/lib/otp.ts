import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { requireSecret } from './env'

export const OTP_TTL_MS = 10 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5

export function createOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

export function hashOtp(email: string, purpose: 'signup' | 'login', code: string): string {
  return createHmac('sha256', requireSecret('SESSION_SECRET'))
    .update(`email-otp|${purpose}|${email}|${code}`)
    .digest('hex')
}

export function verifyOtpHash(
  email: string,
  purpose: 'signup' | 'login',
  code: string,
  expectedHash: string,
): boolean {
  const actual = Buffer.from(hashOtp(email, purpose, code), 'hex')
  const expected = Buffer.from(expectedHash, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
