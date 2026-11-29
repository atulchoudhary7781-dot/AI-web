/** Authoritative wall clocks — never let the model invent a date or time. */

export type ClockPlace = { label: string; timeZone: string }

const ZONES: Record<string, ClockPlace | ClockPlace[]> = {
  utc: { label: 'UTC', timeZone: 'UTC' },
  gmt: { label: 'GMT', timeZone: 'UTC' },
  india: { label: 'India', timeZone: 'Asia/Kolkata' },
  bharat: { label: 'India', timeZone: 'Asia/Kolkata' },
  hindustan: { label: 'India', timeZone: 'Asia/Kolkata' },
  ist: { label: 'India', timeZone: 'Asia/Kolkata' },
  delhi: { label: 'Delhi, India', timeZone: 'Asia/Kolkata' },
  mumbai: { label: 'Mumbai, India', timeZone: 'Asia/Kolkata' },
  bangalore: { label: 'Bengaluru, India', timeZone: 'Asia/Kolkata' },
  bengaluru: { label: 'Bengaluru, India', timeZone: 'Asia/Kolkata' },
  chennai: { label: 'Chennai, India', timeZone: 'Asia/Kolkata' },
  kolkata: { label: 'Kolkata, India', timeZone: 'Asia/Kolkata' },
  hyderabad: { label: 'Hyderabad, India', timeZone: 'Asia/Kolkata' },
  pune: { label: 'Pune, India', timeZone: 'Asia/Kolkata' },
  pakistan: { label: 'Pakistan', timeZone: 'Asia/Karachi' },
  karachi: { label: 'Karachi, Pakistan', timeZone: 'Asia/Karachi' },
  lahore: { label: 'Lahore, Pakistan', timeZone: 'Asia/Karachi' },
  islamabad: { label: 'Islamabad, Pakistan', timeZone: 'Asia/Karachi' },
  bangladesh: { label: 'Bangladesh', timeZone: 'Asia/Dhaka' },
  dhaka: { label: 'Dhaka, Bangladesh', timeZone: 'Asia/Dhaka' },
  nepal: { label: 'Nepal', timeZone: 'Asia/Kathmandu' },
  kathmandu: { label: 'Kathmandu, Nepal', timeZone: 'Asia/Kathmandu' },
  'sri lanka': { label: 'Sri Lanka', timeZone: 'Asia/Colombo' },
  colombo: { label: 'Colombo, Sri Lanka', timeZone: 'Asia/Colombo' },
  dubai: { label: 'Dubai, UAE', timeZone: 'Asia/Dubai' },
  uae: { label: 'United Arab Emirates', timeZone: 'Asia/Dubai' },
  'abu dhabi': { label: 'Abu Dhabi, UAE', timeZone: 'Asia/Dubai' },
  qatar: { label: 'Qatar', timeZone: 'Asia/Qatar' },
  doha: { label: 'Doha, Qatar', timeZone: 'Asia/Qatar' },
  'saudi arabia': { label: 'Saudi Arabia', timeZone: 'Asia/Riyadh' },
  riyadh: { label: 'Riyadh, Saudi Arabia', timeZone: 'Asia/Riyadh' },
  kuwait: { label: 'Kuwait', timeZone: 'Asia/Kuwait' },
  singapore: { label: 'Singapore', timeZone: 'Asia/Singapore' },
  'hong kong': { label: 'Hong Kong', timeZone: 'Asia/Hong_Kong' },
  japan: { label: 'Japan', timeZone: 'Asia/Tokyo' },
  tokyo: { label: 'Tokyo, Japan', timeZone: 'Asia/Tokyo' },
  jst: { label: 'Japan', timeZone: 'Asia/Tokyo' },
  china: { label: 'China', timeZone: 'Asia/Shanghai' },
  beijing: { label: 'Beijing, China', timeZone: 'Asia/Shanghai' },
  shanghai: { label: 'Shanghai, China', timeZone: 'Asia/Shanghai' },
  'south korea': { label: 'South Korea', timeZone: 'Asia/Seoul' },
  korea: { label: 'South Korea', timeZone: 'Asia/Seoul' },
  seoul: { label: 'Seoul, South Korea', timeZone: 'Asia/Seoul' },
  thailand: { label: 'Thailand', timeZone: 'Asia/Bangkok' },
  bangkok: { label: 'Bangkok, Thailand', timeZone: 'Asia/Bangkok' },
  indonesia: { label: 'Indonesia', timeZone: 'Asia/Jakarta' },
  jakarta: { label: 'Jakarta, Indonesia', timeZone: 'Asia/Jakarta' },
  vietnam: { label: 'Vietnam', timeZone: 'Asia/Ho_Chi_Minh' },
  malaysia: { label: 'Malaysia', timeZone: 'Asia/Kuala_Lumpur' },
  philippines: { label: 'Philippines', timeZone: 'Asia/Manila' },
  manila: { label: 'Manila, Philippines', timeZone: 'Asia/Manila' },
  myanmar: { label: 'Myanmar', timeZone: 'Asia/Yangon' },
  iran: { label: 'Iran', timeZone: 'Asia/Tehran' },
  tehran: { label: 'Tehran, Iran', timeZone: 'Asia/Tehran' },
  israel: { label: 'Israel', timeZone: 'Asia/Jerusalem' },
  turkey: { label: 'Turkey', timeZone: 'Europe/Istanbul' },
  istanbul: { label: 'Istanbul, Turkey', timeZone: 'Europe/Istanbul' },
  russia: { label: 'Moscow, Russia', timeZone: 'Europe/Moscow' },
  moscow: { label: 'Moscow, Russia', timeZone: 'Europe/Moscow' },
  uk: { label: 'United Kingdom', timeZone: 'Europe/London' },
  britain: { label: 'United Kingdom', timeZone: 'Europe/London' },
  england: { label: 'England, United Kingdom', timeZone: 'Europe/London' },
  london: { label: 'London, United Kingdom', timeZone: 'Europe/London' },
  bst: { label: 'United Kingdom', timeZone: 'Europe/London' },
  france: { label: 'France', timeZone: 'Europe/Paris' },
  paris: { label: 'Paris, France', timeZone: 'Europe/Paris' },
  germany: { label: 'Germany', timeZone: 'Europe/Berlin' },
  berlin: { label: 'Berlin, Germany', timeZone: 'Europe/Berlin' },
  cet: { label: 'Central Europe', timeZone: 'Europe/Berlin' },
  spain: { label: 'Spain', timeZone: 'Europe/Madrid' },
  madrid: { label: 'Madrid, Spain', timeZone: 'Europe/Madrid' },
  italy: { label: 'Italy', timeZone: 'Europe/Rome' },
  rome: { label: 'Rome, Italy', timeZone: 'Europe/Rome' },
  netherlands: { label: 'Netherlands', timeZone: 'Europe/Amsterdam' },
  amsterdam: { label: 'Amsterdam, Netherlands', timeZone: 'Europe/Amsterdam' },
  switzerland: { label: 'Switzerland', timeZone: 'Europe/Zurich' },
  sweden: { label: 'Sweden', timeZone: 'Europe/Stockholm' },
  norway: { label: 'Norway', timeZone: 'Europe/Oslo' },
  poland: { label: 'Poland', timeZone: 'Europe/Warsaw' },
  ireland: { label: 'Ireland', timeZone: 'Europe/Dublin' },
  dublin: { label: 'Dublin, Ireland', timeZone: 'Europe/Dublin' },
  egypt: { label: 'Egypt', timeZone: 'Africa/Cairo' },
  cairo: { label: 'Cairo, Egypt', timeZone: 'Africa/Cairo' },
  nigeria: { label: 'Nigeria', timeZone: 'Africa/Lagos' },
  lagos: { label: 'Lagos, Nigeria', timeZone: 'Africa/Lagos' },
  kenya: { label: 'Kenya', timeZone: 'Africa/Nairobi' },
  nairobi: { label: 'Nairobi, Kenya', timeZone: 'Africa/Nairobi' },
  'south africa': { label: 'South Africa', timeZone: 'Africa/Johannesburg' },
  johannesburg: { label: 'Johannesburg, South Africa', timeZone: 'Africa/Johannesburg' },
  brazil: { label: 'São Paulo, Brazil', timeZone: 'America/Sao_Paulo' },
  'sao paulo': { label: 'São Paulo, Brazil', timeZone: 'America/Sao_Paulo' },
  mexico: { label: 'Mexico City, Mexico', timeZone: 'America/Mexico_City' },
  canada: { label: 'Toronto, Canada', timeZone: 'America/Toronto' },
  toronto: { label: 'Toronto, Canada', timeZone: 'America/Toronto' },
  vancouver: { label: 'Vancouver, Canada', timeZone: 'America/Vancouver' },
  'new york': { label: 'New York, USA', timeZone: 'America/New_York' },
  nyc: { label: 'New York, USA', timeZone: 'America/New_York' },
  est: { label: 'US Eastern', timeZone: 'America/New_York' },
  et: { label: 'US Eastern', timeZone: 'America/New_York' },
  miami: { label: 'Miami, USA', timeZone: 'America/New_York' },
  washington: { label: 'Washington, D.C., USA', timeZone: 'America/New_York' },
  chicago: { label: 'Chicago, USA', timeZone: 'America/Chicago' },
  cst: { label: 'US Central', timeZone: 'America/Chicago' },
  texas: { label: 'Texas, USA', timeZone: 'America/Chicago' },
  houston: { label: 'Houston, USA', timeZone: 'America/Chicago' },
  denver: { label: 'Denver, USA', timeZone: 'America/Denver' },
  mst: { label: 'US Mountain', timeZone: 'America/Denver' },
  phoenix: { label: 'Phoenix, USA', timeZone: 'America/Phoenix' },
  'los angeles': { label: 'Los Angeles, USA', timeZone: 'America/Los_Angeles' },
  california: { label: 'California, USA', timeZone: 'America/Los_Angeles' },
  seattle: { label: 'Seattle, USA', timeZone: 'America/Los_Angeles' },
  pst: { label: 'US Pacific', timeZone: 'America/Los_Angeles' },
  pt: { label: 'US Pacific', timeZone: 'America/Los_Angeles' },
  hawaii: { label: 'Hawaii, USA', timeZone: 'Pacific/Honolulu' },
  alaska: { label: 'Alaska, USA', timeZone: 'America/Anchorage' },
  usa: [
    { label: 'US Eastern (New York)', timeZone: 'America/New_York' },
    { label: 'US Central (Chicago)', timeZone: 'America/Chicago' },
    { label: 'US Mountain (Denver)', timeZone: 'America/Denver' },
    { label: 'US Pacific (Los Angeles)', timeZone: 'America/Los_Angeles' },
  ],
  america: [
    { label: 'US Eastern (New York)', timeZone: 'America/New_York' },
    { label: 'US Central (Chicago)', timeZone: 'America/Chicago' },
    { label: 'US Mountain (Denver)', timeZone: 'America/Denver' },
    { label: 'US Pacific (Los Angeles)', timeZone: 'America/Los_Angeles' },
  ],
  'united states': [
    { label: 'US Eastern (New York)', timeZone: 'America/New_York' },
    { label: 'US Central (Chicago)', timeZone: 'America/Chicago' },
    { label: 'US Mountain (Denver)', timeZone: 'America/Denver' },
    { label: 'US Pacific (Los Angeles)', timeZone: 'America/Los_Angeles' },
  ],
  amrika: [
    { label: 'US Eastern (New York)', timeZone: 'America/New_York' },
    { label: 'US Central (Chicago)', timeZone: 'America/Chicago' },
    { label: 'US Mountain (Denver)', timeZone: 'America/Denver' },
    { label: 'US Pacific (Los Angeles)', timeZone: 'America/Los_Angeles' },
  ],
  australia: { label: 'Sydney, Australia', timeZone: 'Australia/Sydney' },
  sydney: { label: 'Sydney, Australia', timeZone: 'Australia/Sydney' },
  melbourne: { label: 'Melbourne, Australia', timeZone: 'Australia/Melbourne' },
  perth: { label: 'Perth, Australia', timeZone: 'Australia/Perth' },
  'new zealand': { label: 'New Zealand', timeZone: 'Pacific/Auckland' },
  auckland: { label: 'Auckland, New Zealand', timeZone: 'Pacific/Auckland' },
}

function ianaAliasMap(): Record<string, ClockPlace> {
  const extra: Record<string, ClockPlace> = {}
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    const zones = intl.supportedValuesOf?.('timeZone') || []
    for (const tz of zones) {
      if (!tz.includes('/') || tz.startsWith('Etc/')) continue
      const city = (tz.split('/').pop() || '').replace(/_/g, ' ')
      const alias = city.toLowerCase().trim()
      if (alias.length < 4) continue
      if (!extra[alias]) extra[alias] = { label: city, timeZone: tz }
    }
  } catch {
    /* runtime without IANA list */
  }
  return extra
}

let PACK: Record<string, ClockPlace | ClockPlace[]> | null = null
let ALIASES: string[] = []

function pack() {
  if (PACK) return PACK
  PACK = { ...ianaAliasMap(), ...ZONES }
  ALIASES = Object.keys(PACK).sort((a, b) => b.length - a.length)
  return PACK
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date())
    return true
  } catch {
    return false
  }
}

export function asTimeZone(value: unknown): string {
  if (typeof value !== 'string') return 'UTC'
  const tz = value.trim()
  if (tz.length < 3 || tz.length > 64) return 'UTC'
  if (!/^[A-Za-z0-9_+\-/]+$/.test(tz)) return 'UTC'
  return isValidTimeZone(tz) ? tz : 'UTC'
}

export function asLocale(value: unknown): string {
  if (typeof value !== 'string') return 'en'
  const loc = value.trim()
  if (!/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8})*$/.test(loc)) return 'en'
  return loc.replace('_', '-')
}

export function formatClock(now: Date, timeZone: string, locale = 'en-GB'): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : 'UTC'
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZoneName: 'shortOffset',
    }).format(now)
  } catch {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZoneName: 'shortOffset',
    }).format(now)
  }
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function placesInMessage(message: string): ClockPlace[] {
  pack()
  const text = message.toLowerCase()
  const out: ClockPlace[] = []
  const seen = new Set<string>()
  for (const alias of ALIASES) {
    const re = new RegExp(`(?:^|[^a-z])${escapeRegExp(alias)}(?:[^a-z]|$)`, 'i')
    if (!re.test(text)) continue
    const hit = pack()[alias]
    if (!hit) continue
    const list = Array.isArray(hit) ? hit : [hit]
    for (const place of list) {
      const key = `${place.label}|${place.timeZone}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(place)
    }
  }
  return out
}

export function looksLikeClockQuestion(message: string): boolean {
  const t = message.trim()
  if (!t || t.length > 220) return false
  return /\b(time|date|today|tonight|timezone|time zone|clock|samay|waqt|tarikh|tareekh|aaj|abhi|kitne baje|baje hain|ghanta|din|day is it|what day|hora|fecha|hoy|heure|aujourd'hui|zeit|uhr|oggi|ora|hoje|data|tid|время|сегодня|وقت|اليوم|几点|现在|時間|今日|지금|오늘)\b/i.test(
    t
  )
}

export function isPureClockQuestion(message: string): boolean {
  if (!looksLikeClockQuestion(message)) return false
  if (
    /\b(news|headline|headlines|weather|score|stock|price|election|match|kya hua|update|trending|gold rate|petrol)\b/i.test(
      message
    )
  ) {
    return false
  }
  const words = message.trim().split(/\s+/).length
  return words <= 16
}

export function buildClockContext(
  now: Date,
  userTimeZone: string,
  message: string
): string {
  const userLine = formatClock(now, userTimeZone)
  const utcLine = formatClock(now, 'UTC', 'en-GB')
  const extras = placesInMessage(message)
  const extraLines = extras
    .map((p) => `- ${p.label} (${p.timeZone}): ${formatClock(now, p.timeZone)}`)
    .join('\n')
  return [
    'AUTHORITATIVE CLOCK — copy these values; never guess a date or time from memory.',
    `- Instant UTC: ${utcLine}`,
    `- User local clock (${userTimeZone}): ${userLine}`,
    extraLines ? `- Named places in this message:\n${extraLines}` : '',
    'Rules: If they ask the time/date with no city, answer ONLY the user local clock. If they name a city or country, use that place. Always include the place and timezone offset. DST is already applied in these numbers.',
  ]
    .filter(Boolean)
    .join('\n')
}

export function clockAnswer(
  message: string,
  userTimeZone: string,
  locale: string
): string {
  const now = new Date()
  const hindi = /[\u0900-\u097F]/.test(message) || /\b(kya|hai|aaj|abhi|samay|tarikh|batao|bata)\b/i.test(message)
  const places = placesInMessage(message)
  const lines: string[] = []

  if (places.length === 0) {
    const local = formatClock(now, userTimeZone, locale)
    lines.push(
      hindi
        ? `Abhi **${local}** hai — yeh aapke current location ka time hai (${userTimeZone}).`
        : `It is **${local}** where you are right now (${userTimeZone}).`
    )
  } else {
    for (const place of places) {
      const stamp = formatClock(now, place.timeZone, locale)
      lines.push(
        hindi
          ? `**${place.label}**: ${stamp} (\`${place.timeZone}\`)`
          : `**${place.label}**: ${stamp} (\`${place.timeZone}\`)`
      )
    }
  }

  const rec = hindi
    ? `\n\n**Recommended**\n- London ka time kya hai?\n- UTC mein abhi kitne baje hain?\n- Aaj ki date poori likho.`
    : `\n\n**Recommended**\n- What time is it in London?\n- What is the time in UTC right now?\n- Write today's date in full.`

  return `${lines.join('\n')}${rec}`
}
