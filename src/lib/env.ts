/**
 * NEXUS AI — Environment & secret validation
 * ==========================================
 * Har secret ek hi jagah se aata hai. Missing secret par production me
 * loud failure (500), dev me safe fallback + warning.
 *
 * Kabhi bhi `process.env.X || 'hardcoded-default'` mat likho — wo
 * production me chup-chaap insecure default chala deta hai.
 */

const isProd = process.env.NODE_ENV === 'production'

/** Dev-only stable fallback so local work never breaks. */
const DEV_SECRET = 'nexus-dev-only-secret-do-not-use-in-production'

export class MissingSecretError extends Error {
  constructor(name: string) {
    super(
      `[security] Missing required secret: ${name}. ` +
        `Add it to your environment (see .env.example) before using this feature.`,
    )
    this.name = 'MissingSecretError'
  }
}

/**
 * Read a secret. Returns dev fallback outside production, throws in production.
 * Server-only — never import this from a client component.
 */
export function requireSecret(name: string): string {
  const value = (process.env[name] || '').trim()
  if (value.length >= 16) return value
  if (isProd) throw new MissingSecretError(name)
  return DEV_SECRET
}

export function hasSecret(name: string): boolean {
  return ((process.env[name] || '').trim().length >= 16)
}

/** True when a real database is configured (not a placeholder / localhost). */
export function dbConfigured(): boolean {
  const url = (process.env.DATABASE_URL || '').trim()
  if (!url) return false
  const lower = url.toLowerCase()
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return false
  if (lower.includes('user:pass@')) return false
  if (lower.includes('placeholder')) return false
  return true
}

/** Public app URL used for email links / redirects. */
export function appUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXUS_APP_URL || '').trim()
  if (raw) return raw.replace(/\/$/, '')
  return 'http://localhost:3000'
}

export function isProduction(): boolean {
  return isProd
}

/** Vercel / HTTPS par cookie `Secure` flag zaroori hai. */
export function shouldUseSecureCookies(): boolean {
  if (isProd) return true
  return process.env.VERCEL === '1' || appUrl().startsWith('https')
}
