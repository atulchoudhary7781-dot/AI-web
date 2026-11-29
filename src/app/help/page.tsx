'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { BookOpen, ChevronDown, HelpCircle, Mail, MessageCircle, Search, Send } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'

const FAQS = [
  { cat: 'Getting Started', q: 'How do I create an account?', a: 'Open Sign Up, enter your name, email and password. You can also chat as a guest without an account.' },
  { cat: 'Getting Started', q: 'Is NEXUS AI free to use?', a: 'Yes. Guests get 6 chats. After login, each account gets 30 chats per day. Your limit is only yours — it does not block other users.' },
  { cat: 'Getting Started', q: 'What AI models are available?', a: 'The chat box lists only live models: NEXUS Auto, Ling 3.2 Flash, Gemma 4 31B, Gemma 4 26B, Nemotron Lightning, Flint, and LFM 1.7B.' },
  { cat: 'Account & Billing', q: 'How do I upgrade to PRO?', a: 'Visit the Pricing page and choose Pro. Subscription checkout will go live shortly — the plan is marked Coming Soon until then.' },
  { cat: 'Account & Billing', q: 'Can I cancel my subscription anytime?', a: 'Yes. Cancel anytime from Settings. Access continues until the end of the billing period.' },
  { cat: 'Account & Billing', q: 'Do you offer refunds?', a: 'Monthly plans can be refunded within 7 days if you have not exceeded fair-use limits. Yearly plans are prorated for unused months.' },
  { cat: 'Features & Usage', q: 'How many chats can I have?', a: 'Guests get 6 chats. After you log in or create an account, you get 30 chats per day. Limits reset in 1 day and are counted separately for each user.' },
  { cat: 'Features & Usage', q: 'Is my chat history saved?', a: 'Yes, after you sign in. Guest chats stay only in this browser session.' },
  { cat: 'Features & Usage', q: 'Can I use NEXUS AI on mobile?', a: 'Yes. The layout is responsive — use the menu button to open the sidebar on phones.' },
]

const CATS = ['All', 'Getting Started', 'Account & Billing', 'Features & Usage']

export default function HelpPage() {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('All')
  const [open, setOpen] = useState<number | null>(0)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)

  const items = useMemo(() => {
    return FAQS.filter((f) => {
      const inCat = cat === 'All' || f.cat === cat
      const q = query.trim().toLowerCase()
      const inQ = !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
      return inCat && inQ
    })
  }, [query, cat])

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
        <div className="mb-8 text-center">
          <div className="liquid-glass-primary mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14">
            <HelpCircle className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Help</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Answers, chat, or a request — same NEXUS AI, simple black.
          </p>
          <label className="relative mx-auto mt-6 block max-w-xl">
            <span className="sr-only">Search help</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for answers…"
              className="input-dark with-icon"
            />
          </label>
        </div>

        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-white">Contact</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <article className="liquid-panel rounded-2xl p-4">
              <div className="mb-2 flex items-center gap-2 text-white">
                <MessageCircle className="h-4 w-4" />
                <h3 className="text-sm font-semibold">Live chat</h3>
              </div>
              <p className="text-sm text-slate-400">Ask in the product, any time.</p>
              <Link href="/chat" className="mt-3 inline-block text-sm font-medium text-white underline underline-offset-2">
                Open Chat
              </Link>
            </article>
            <article className="liquid-panel rounded-2xl p-4">
              <div className="mb-2 flex items-center gap-2 text-white">
                <Mail className="h-4 w-4" />
                <h3 className="text-sm font-semibold">Email</h3>
              </div>
              <p className="text-sm text-slate-400">Write us anytime.</p>
              <a href="mailto:support@nexusai.app" className="mt-3 inline-block text-sm font-medium text-white underline underline-offset-2">
                support@nexusai.app
              </a>
            </article>
            <article className="liquid-panel rounded-2xl p-4">
              <div className="mb-2 flex items-center gap-2 text-white">
                <BookOpen className="h-4 w-4" />
                <h3 className="text-sm font-semibold">Articles</h3>
              </div>
              <p className="text-sm text-slate-400">Common questions below.</p>
              <a href="#faq" className="mt-3 inline-block text-sm font-medium text-white underline underline-offset-2">
                View FAQs
              </a>
            </article>
          </div>
        </section>

        <section id="faq" className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-white">Frequently asked questions</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCat(c)
                  setOpen(0)
                }}
                className={`min-h-11 rounded-full px-3.5 text-sm font-medium ${
                  cat === c
                    ? 'liquid-glass-primary text-black'
                    : 'border border-[#2a2a2a] bg-[#111111] text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="liquid-panel divide-y divide-[#2a2a2a] overflow-hidden rounded-2xl">
            {items.map((item, i) => {
              const isOpen = open === i
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex min-h-12 w-full items-center justify-between gap-4 px-4 py-3 text-left sm:px-5"
                  >
                    <span className="text-sm font-medium text-white">{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen ? (
                    <p className="px-4 pb-4 text-sm leading-relaxed text-slate-400 sm:px-5">{item.a}</p>
                  ) : null}
                </div>
              )
            })}
            {items.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-400">No matching articles. Try another search.</p>
            ) : null}
          </div>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-8">
          <h2 className="text-lg font-semibold text-white">Submit a request</h2>
          <p className="mt-1 text-sm text-slate-400">Can’t find what you’re looking for? Let us know.</p>
          {sent ? (
            <p className="mt-5 rounded-xl border border-[#2a2a2a] bg-[#111111] px-4 py-3 text-sm text-white">
              Request sent. We’ll reply to {email || 'your inbox'} soon.
            </p>
          ) : (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                setSent(true)
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-white">Name</span>
                <input
                  className="input-dark"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-white">Email</span>
                <input
                  className="input-dark"
                  type="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-white">Message</span>
                <textarea
                  className="input-dark min-h-28 rounded-2xl"
                  placeholder="How can we help?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </label>
              <button
                type="submit"
                className="liquid-glass-primary flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-black"
              >
                <Send className="h-4 w-4" />
                Send request
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  )
}
