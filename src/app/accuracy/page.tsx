'use client'

import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'

export default function AccuracyPage() {
  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <div className="border-b border-white/10">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 md:px-8 py-5 sm:py-6">
          <div className="flex items-center gap-4">
            <Link
              href="/chat"
              className="liquid-glass flex h-10 w-10 items-center justify-center rounded-xl text-amber-100"
              aria-label="Back to chat"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">NEXUS AI can make mistakes</h1>
              <p className="text-sm text-gray-400 mt-1">Check important info before you rely on it</p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-3 sm:px-4 md:px-8 py-6 sm:py-8 pb-16 space-y-5">
        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">What this means</h2>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            NEXUS AI is an AI assistant. It can be wrong, incomplete, or out of date. Treat every
            reply as a draft to check — not as a final source of truth.
          </p>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Check important info</h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-gray-300">
            <li>Names, numbers, dates, quotes, and citations can be off.</li>
            <li>Code may not run as written. Read it before you use it.</li>
            <li>News and “today” answers use live web search, but sources can still conflict.</li>
            <li>If a fact matters, confirm it with a primary source.</li>
          </ul>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Not professional advice</h2>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            NEXUS AI is not a doctor, lawyer, or financial adviser. For health, legal, tax, or
            money decisions, talk to a qualified person. Do not use a chat reply as a diagnosis,
            a contract, or an investment call.
          </p>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Time and place</h2>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            Clocks use your local zone. If you name another city or country, that place’s time is
            used. Still double-check anything time-critical — flights, exams, markets, medicine.
          </p>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Privacy</h2>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            Do not share passwords, OTPs, bank details, or secrets you would not want stored.
            Guest chats stay in this browser. Signed-in history is saved on this device for you.
          </p>
        </section>

        <section className="liquid-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Your judgment</h2>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            You decide what to send, save, or act on. NEXUS AI can help you write, code, research,
            and think — it does not replace your own check.
          </p>
        </section>

        <p className="px-1 text-xs text-gray-500">Updated 17 November 2026</p>
      </main>
    </div>
  )
}
