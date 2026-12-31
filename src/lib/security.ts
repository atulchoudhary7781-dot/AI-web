/**
 * NEXUS AI — Security utilities
 * ============================
 * IMPORTANT design change (v2):
 *  - Prompt me SQL/XSS keywords hone se block NAHI karte. "SELECT * FROM users"
 *    ya "print()" ek valid coding question hai. SQL injection ka ilaaj
 *    parameterised queries / Prisma hai — input par regex nahi.
 *  - Jo cheez actually dangerous hai (HTML/script injection, path traversal,
 *    control characters) uska server-side sanitization hota hai.
 *  - Auth ki asli security `lib/authSession.ts` + bcrypt me hai.
 */

interface ValidationResult {
  valid: boolean
  value: any
  errors?: string[]
  sanitized?: boolean
}

interface SanitizeOptions {
  maxLength?: number
  /** @deprecated Kept for existing callers; special characters are preserved by default. */
  allowSpecialChars?: boolean
  allowNewlines?: boolean
  trim?: boolean
  lowercase?: boolean
  uppercase?: boolean
}

const MAX_LENGTHS = {
  name: 100,
  email: 254,
  password: 128,
  message: 10000,
  searchQuery: 500,
  filename: 255,
  token: 512,
  url: 2048,
  phone: 20,
  bio: 500,
  title: 200,
  description: 2000,
} as const

const PATTERNS = {
  email: /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/,
  // Password: printable ASCII, min 8 (strength alag se check hoti hai)
  password: /^[\x20-\x7E]{8,}$/,
  filename: /^[a-zA-Z0-9_\-. ]+$/,
  phone: /^\+?[1-9]\d{6,14}$/,
}

/** Control chars (NUL, \x07 etc.) — ye header/log injection karte hain. */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

// ==================== VALIDATION ====================

export function validateEmail(email: unknown): ValidationResult {
  if (typeof email !== 'string') return { valid: false, value: null, errors: ['Email is required'] }
  const value = email.trim().toLowerCase()
  if (!value) return { valid: false, value: null, errors: ['Email is required'] }
  if (value.length > MAX_LENGTHS.email) {
    return { valid: false, value: null, errors: ['Email is too long'] }
  }
  if (!PATTERNS.email.test(value)) {
    return { valid: false, value, errors: ['Invalid email format'] }
  }
  return { valid: true, value }
}

/**
 * Password validation — length + common-password block.
 * Hash bcrypt se hota hai (see lib/accounts.ts), yahan sirf policy.
 */
export function validatePassword(password: unknown): ValidationResult {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, value: null, errors: ['Password must be at least 8 characters'] }
  }
  if (password.length > MAX_LENGTHS.password) {
    return { valid: false, value: null, errors: ['Password is too long (max 128)'] }
  }
  if (!PATTERNS.password.test(password)) {
    return { valid: false, value: null, errors: ['Password contains unsupported characters'] }
  }
  const weak = [
    'password', 'password1', '12345678', '123456789', 'qwertyui', 'qwerty123',
    'admin123', 'letmein1', 'welcome1', 'iloveyou', 'nexus123',
  ]
  if (weak.includes(password.toLowerCase())) {
    return { valid: false, value: null, errors: ['That password is too common. Pick a stronger one.'] }
  }
  return { valid: true, value: password }
}

export function validateName(name: unknown): ValidationResult {
  if (typeof name !== 'string') return { valid: false, value: null, errors: ['Name is required'] }
  const value = name.replace(CONTROL_CHARS, '').replace(/[<>]/g, '').trim().slice(0, MAX_LENGTHS.name)
  if (value.length < 2) {
    return { valid: false, value: null, errors: ['Name must be at least 2 characters'] }
  }
  return { valid: true, value }
}

/**
 * Chat message validation. Ye sirf size/control-char enforce karta hai.
 * Coding questions ("SELECT ...", "print()", "{...}") allowed hain.
 */
export function validateMessage(message: unknown): ValidationResult {
  if (typeof message !== 'string') {
    return { valid: false, value: null, errors: ['Message is required'] }
  }
  const value = message
    .replace(/\r\n/g, '\n')
    .replace(CONTROL_CHARS, '')
    .trim()
    .slice(0, MAX_LENGTHS.message)

  if (!value) return { valid: false, value: null, errors: ['Message is required'] }
  return { valid: true, value, sanitized: true }
}

export function validateSearchQuery(query: unknown): ValidationResult {
  if (typeof query !== 'string') {
    return { valid: false, value: null, errors: ['Search query is required'] }
  }
  const value = query.replace(CONTROL_CHARS, '').trim().slice(0, MAX_LENGTHS.searchQuery)
  if (!value) return { valid: false, value: null, errors: ['Search query is required'] }
  return { valid: true, value }
}

export function validateToken(token: unknown): ValidationResult {
  if (typeof token !== 'string' || !/^[A-Za-z0-9._-]{16,512}$/.test(token)) {
    return { valid: false, value: null, errors: ['Invalid token'] }
  }
  return { valid: true, value: token }
}

export function validateURL(url: unknown): ValidationResult {
  if (typeof url !== 'string') return { valid: false, value: null, errors: ['URL is required'] }
  try {
    const parsed = new URL(url.trim())
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, value: null, errors: ['Only HTTP/HTTPS URLs are allowed'] }
    }
    return { valid: true, value: parsed.toString().slice(0, MAX_LENGTHS.url) }
  } catch {
    return { valid: false, value: null, errors: ['Invalid URL'] }
  }
}

/** Upload filename — path traversal aur dangerous extensions block. */
export function validateFilename(filename: unknown): ValidationResult {
  if (typeof filename !== 'string') {
    return { valid: false, value: null, errors: ['Filename is required'] }
  }
  const base = filename.split(/[\\/]/).pop() || ''
  const value = base.replace(CONTROL_CHARS, '').trim().slice(0, MAX_LENGTHS.filename)
  if (!value || value.includes('..') || !PATTERNS.filename.test(value)) {
    return { valid: false, value: null, errors: ['Invalid filename'] }
  }
  const ext = value.toLowerCase().slice(value.lastIndexOf('.'))
  const blocked = ['.exe', '.bat', '.cmd', '.sh', '.php', '.asp', '.jsp', '.dll', '.msi', '.com', '.scr']
  if (blocked.includes(ext)) {
    return { valid: false, value: null, errors: ['File type not allowed'] }
  }
  return { valid: true, value }
}

// ==================== SANITIZATION ====================

/**
 * Strip control chars, optionally collapse to single line, enforce length.
 * Note: HTML escaping yahan **nahi** hoti — React output escape karta hai.
 * Escaping sirf tab karo jab value HTML me inject ho rahi ho.
 */
export function sanitizeString(input: unknown, options: SanitizeOptions = {}): string | null {
  if (input === undefined || input === null) return null
  let result = String(input).replace(CONTROL_CHARS, '')
  if (options.maxLength && result.length > options.maxLength) {
    result = result.slice(0, options.maxLength)
  }
  if (options.trim !== false) result = result.trim()
  if (!options.allowNewlines) result = result.replace(/[\r\n]+/g, ' ')
  if (options.lowercase) result = result.toLowerCase()
  if (options.uppercase) result = result.toUpperCase()
  return result.length ? result : null
}

export function removeHTML(input: string): string {
  return input
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
}

export function escapeSpecialChars(input: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }
  return input.replace(/[&<>"']/g, (c) => map[c])
}

export function sanitizeObject<T extends Record<string, any>>(
  obj: T,
  options: SanitizeOptions = {},
): Partial<T> {
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') out[key] = sanitizeString(value, options)
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = sanitizeObject(value as Record<string, any>, options)
    } else if (Array.isArray(value)) {
      out[key] = value.slice(0, 200).map((item) => (typeof item === 'string' ? sanitizeString(item, options) : item))
    } else out[key] = value
  }
  return out as Partial<T>
}

/**
 * Sirf un cheezon ko flag karo jo genuinely khatarnak hain *jab render ho*:
 * raw script/iframe injection. Ye chat prompt par use NA karo.
 */
export function checkForDangerousContent(input: string): boolean {
  if (typeof input !== 'string') return false
  return /<\s*(script|iframe|object|embed|svg)[\s>]/i.test(input) || /^\s*javascript\s*:/i.test(input)
}

// ==================== HELPERS ====================

export function isBotRequest(userAgent: string | null): boolean {
  if (!userAgent) return true
  const bots = [/bot/i, /crawler/i, /spider/i, /scraper/i, /curl/i, /wget/i, /python-requests/i, /go-http/i]
  const good = [/googlebot/i, /bingbot/i, /slurp/i, /duckduckbot/i]
  return bots.some((p) => p.test(userAgent)) && !good.some((p) => p.test(userAgent))
}

export function generateSecureToken(length = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, length)
}

/**
 * @deprecated SHA-256 + salt password hashing ke liye **unsafe** hai.
 * Use `hashPassword` / `verifyPassword` from `lib/accounts.ts` (bcrypt).
 */
export async function hashPassword(password: string): Promise<string> {
  const { hashPassword: bcryptHash } = await import('./accounts')
  return bcryptHash(password)
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const { verifyPassword: bcryptVerify } = await import('./accounts')
  return bcryptVerify(password, stored)
}

export function generateCSRFToken(): string {
  return generateSecureToken(32)
}

export function validateCSRFToken(token: string, expected: string): boolean {
  if (!token || !expected || token.length !== expected.length) return false
  const a = new TextEncoder().encode(token)
  const b = new TextEncoder().encode(expected)
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export default {
  validateEmail,
  validatePassword,
  validateName,
  validateMessage,
  validateToken,
  validateURL,
  validateFilename,
  validateSearchQuery,
  sanitizeString,
  sanitizeObject,
  removeHTML,
  escapeSpecialChars,
  checkForDangerousContent,
  isBotRequest,
  generateSecureToken,
  hashPassword,
  verifyPassword,
  generateCSRFToken,
  validateCSRFToken,
}
