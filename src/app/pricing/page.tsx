'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Building2, Check, ChevronDown, Clock, Crown, Lock, Sparkles, X } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { getSessionUser } from '@/lib/session'

type Currency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED' | 'JPY'
type Period = 'monthly' | 'yearly'

const CURRENCIES: { id: Currency; label: string }[] = [
  { id: 'USD', label: 'USD $' },
  { id: 'INR', label: 'INR ₹' },
  { id: 'EUR', label: 'EUR €' },
  { id: 'GBP', label: 'GBP £' },
  { id: 'AED', label: 'AED د.إ' },
  { id: 'JPY', label: 'JPY ¥' },
]

/** USD units per 1 USD. Display only — billed later in the selected currency. */
const USD_RATES: Record<Currency, number> = {
  USD: 1,
  INR: 91,
  EUR: 0.91,
  GBP: 0.76,
  AED: 3.67,
  JPY: 157,
}

const LOCALE: Record<Currency, string> = {
  USD: 'en-US',
  INR: 'en-IN',
  EUR: 'de-DE',
  GBP: 'en-GB',
  AED: 'en-AE',
  JPY: 'ja-JP',
}

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    usdMonth: 0,
    description: 'Live now. Guest or signed in.',
    icon: Sparkles,
    features: [
      { text: '6 chats a day as a guest', on: true },
      { text: '30 chats a day after login (local midnight)', on: true },
      { text: 'Live web for today and news', on: true },
      { text: 'Clock for your place, or a named city', on: true },
      { text: 'Files and images in chat', on: true },
      { text: 'History on this device', on: true },
      { text: 'Priority queue', on: false },
      { text: 'Team seats', on: false },
    ],
    cta: 'Get Started',
    href: '/signup',
    soon: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    usdMonth: 20,
    description: 'More chats. Same product, fewer limits.',
    icon: Crown,
    features: [
      { text: '300 chats a day', on: true },
      { text: 'Everything in Free', on: true },
      { text: 'Longer saved history', on: true },
      { text: 'Priority replies', on: true },
      { text: 'Files and images', on: true },
      { text: 'Email support', on: true },
      { text: 'Team seats', on: false },
      { text: 'Custom models', on: false },
    ],
    cta: 'Coming soon',
    href: null,
    soon: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    usdMonth: 49,
    description: 'For teams that need a seat and a bill.',
    icon: Building2,
    features: [
      { text: 'Everything in Pro', on: true },
      { text: 'Shared workspace', on: true },
      { text: 'Admin controls', on: true },
      { text: 'Usage export', on: true },
      { text: 'Dedicated support', on: true },
      { text: 'Invoice / PO', on: true },
      { text: 'SSO', on: true },
      { text: 'Custom models', on: true },
    ],
    cta: 'Coming soon',
    href: null,
    soon: true,
  },
]

function money(usd: number, currency: Currency) {
  const value = usd * USD_RATES[currency]
  return new Intl.NumberFormat(LOCALE[currency], {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'JPY' || value >= 100 ? 0 : 2,
  }).format(value)
}

function detectCurrency(): Currency {
  if (typeof window === 'undefined') return 'USD'
  const stored = localStorage.getItem('nexus_currency') as Currency | null
  if (stored && USD_RATES[stored]) return stored
  const lang = (navigator.language || '').toLowerCase()
  let tz = ''
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    /* ignore */
  }
  if (lang.includes('-in') || tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'INR'
  if (lang.startsWith('ja') || tz.startsWith('Asia/Tokyo')) return 'JPY'
  if (lang.includes('-ae') || tz === 'Asia/Dubai') return 'AED'
  if (lang.startsWith('en-gb') || tz === 'Europe/London') return 'GBP'
  if (lang.startsWith('de') || lang.startsWith('fr') || lang.startsWith('es') || tz.startsWith('Europe/')) return 'EUR'
  return 'USD'
}

export default function PricingPage() {
  const [period, setPeriod] = useState<Period>('monthly')
  const [currency, setCurrency] = useState<Currency>('USD')
  const [loggedIn, setLoggedIn] = useState(false)

  useEffect(() => {
    setCurrency(detectCurrency())
    setLoggedIn(Boolean(getSessionUser()))
  }, [])

  const setCur = (next: Currency) => {
    setCurrency(next)
    localStorage.setItem('nexus_currency', next)
  }

  const yearlyFactor = 0.8

  const rows = useMemo(
    () =>
      PLANS.map((plan) => {
        const month = period === 'yearly' ? plan.usdMonth * yearlyFactor : plan.usdMonth
        const yearSave = plan.usdMonth * 12 - plan.usdMonth * yearlyFactor * 12
        if (plan.id === 'free' && loggedIn) {
          return { ...plan, month, yearSave, href: '/chat', cta: 'Open Chat' }
        }
        return { ...plan, month, yearSave }
      }),
    [period, loggedIn],
  )

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-4 sm:py-12 md:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-bold text-white sm:text-4xl">Pricing</h1>
          <p className="mt-3 text-sm text-gray-400 sm:text-base">
            Free is live. Pro and Enterprise prices below — checkout comes next.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <div className="flex rounded-full border border-[#2a2a2a] p-1">
            {(['monthly', 'yearly'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPeriod(item)}
                className={`h-10 min-w-[6.5rem] rounded-full px-4 text-sm capitalize ${
                  period === item ? 'bg-white font-semibold text-black' : 'text-gray-300'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="relative inline-flex h-11 items-center">
            <span className="sr-only">Currency</span>
            <select
              value={currency}
              onChange={(e) => setCur(e.target.value as Currency)}
              className="h-11 appearance-none rounded-full border border-[#2a2a2a] bg-[#111] py-2 pl-4 pr-10 text-sm text-white outline-none"
            >
              {CURRENCIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-gray-400" />
          </label>
        </div>
        {period === 'yearly' && (
          <p className="mt-3 text-center text-sm text-gray-400">Yearly is 20% off the monthly price.</p>
        )}

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {rows.map((plan) => {
            const Icon = plan.icon
            return (
              <article
                key={plan.id}
                className={`liquid-panel relative rounded-2xl p-5 sm:p-6 ${plan.id === 'pro' ? 'border-white/20' : ''}`}
              >
                {plan.soon && (
                  <p className="mb-4 inline-flex items-center gap-1 rounded-full border border-[#2a2a2a] px-3 py-1 text-xs font-semibold text-white">
                    <Lock className="h-3 w-3" />
                    Coming soon
                  </p>
                )}
                {!plan.soon && (
                  <p className="mb-4 inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">Live</p>
                )}
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <h2 className="text-xl font-bold text-white">{plan.name}</h2>
                <p className="mt-1 text-sm text-gray-400">{plan.description}</p>
                <p className="mt-5 flex items-end gap-1">
                  <span className="text-4xl font-bold tabular-nums text-white">
                    {plan.usdMonth === 0 ? 'Free' : money(plan.month, currency)}
                  </span>
                  {plan.usdMonth > 0 && <span className="pb-1 text-sm text-gray-400">/ month</span>}
                </p>
                {period === 'yearly' && plan.usdMonth > 0 && (
                  <p className="mt-1 text-sm text-gray-400">
                    Billed {money(plan.month * 12, currency)} / year · save {money(plan.yearSave, currency)}
                  </p>
                )}
                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature.text} className="flex items-start gap-2 text-sm">
                      {feature.on ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                      ) : (
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-gray-600" />
                      )}
                      <span className={feature.on ? 'text-gray-200' : 'text-gray-600'}>{feature.text}</span>
                    </li>
                  ))}
                </ul>
                {plan.href ? (
                  <Link
                    href={plan.href}
                    className="liquid-glass-primary mt-8 inline-flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-black"
                  >
                    {plan.cta}
                  </Link>
                ) : (
                  <p className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#2a2a2a] text-sm text-gray-400">
                    <Clock className="h-4 w-4" />
                    {plan.cta}
                  </p>
                )}
              </article>
            )
          })}
        </div>

        <section className="mx-auto mt-14 max-w-3xl pb-10">
          <h2 className="mb-6 text-center text-2xl font-bold text-white">Questions</h2>
          <div className="space-y-3">
            <Faq
              q="What does Free include?"
              a="Guest: 6 chats a day. After login: 30 chats a day, reset at midnight in your timezone. Live web, clock, files, and history on this device."
            />
            <Faq
              q="Are Pro and Enterprise prices final?"
              a="Those are the listed prices in your currency. Checkout is not live yet — the Free plan is what you can use today."
            />
            <Faq
              q="Which currency will I pay in?"
              a="Pick USD, INR, EUR, GBP, AED, or JPY. The number on the card is the converted monthly price. We remember your choice on this device."
            />
            <Faq
              q="Can I cancel later?"
              a="Yes. When paid plans launch, you can cancel anytime. Access stays until the end of the period you paid for."
            />
          </div>
        </section>
      </div>
    </div>
  )
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="liquid-panel rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
      >
        <span className="font-medium text-white">{q}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-gray-400 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <p className="px-4 pb-4 text-sm leading-6 text-gray-400 sm:px-5">{a}</p>}
    </div>
  )
}
