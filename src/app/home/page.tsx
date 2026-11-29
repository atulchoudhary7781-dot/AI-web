'use client'

import Link from 'next/link'
import { Heart, Linkedin, MapPin, MessageSquare, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'

const FEATURES = [
  {
    title: 'Write with clarity',
    body: 'Draft emails, essays, captions, and reports. Ask for a shorter, warmer, or more formal version until the words feel right.',
  },
  {
    title: 'Code with context',
    body: 'Paste an error or a snippet. NEXUS explains what broke, sketches a fix, and walks through the change in plain English.',
  },
  {
    title: 'Research faster',
    body: 'Summarize long notes, compare options, and turn scattered thoughts into a clear brief you can actually use.',
  },
  {
    title: 'Work with files',
    body: 'Upload a document or spreadsheet and ask questions. NEXUS reads the content and answers without the fluff.',
  },
]

export default function HomePage() {
  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-14">
        <section className="text-center">
          <div className="liquid-glass-primary mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-400">NEXUS AI</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Ask anything
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
            Writing, code, research, and files — a calm assistant on every device.
            Free: 6 chats as a guest, 30 a day after you log in.
          </p>

          <div className="mx-auto mt-7 flex w-full max-w-md flex-col items-stretch gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link
              href="/chat"
              className="liquid-glass-primary inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-black"
            >
              <MessageSquare className="h-4 w-4" />
              Open Chat
            </Link>
            <Link
              href="/pricing"
              className="liquid-glass inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-semibold text-white"
            >
              View Plans
            </Link>
          </div>
        </section>

        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          {FEATURES.map((item) => (
            <article key={item.title} className="liquid-panel rounded-2xl p-5 text-left">
              <h2 className="text-base font-semibold text-white">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
            </article>
          ))}
        </section>

        <section className="liquid-panel mt-8 overflow-hidden rounded-2xl p-5 sm:p-8">
          <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:gap-8">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-[#2a2a2a] sm:h-28 sm:w-28">
              <img
                src="/creator-avatar.jpg"
                alt="Atul Choudhary, creator of NEXUS AI"
                className="h-full w-full max-w-none object-cover object-[center_20%]"
              />
            </div>
            <div className="min-w-0 w-full text-center md:text-left">
              <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-400">
                <Heart className="h-3.5 w-3.5" />
                Built by
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Atul Choudhary
              </h2>
              <div className="mt-2 flex flex-col items-center gap-1.5 text-sm text-slate-400 sm:flex-row sm:flex-wrap sm:justify-center md:justify-start sm:gap-x-3">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  AI Product Engineer
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  Delhi, India
                </span>
              </div>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400 md:mx-0">
                He builds production AI systems — agentic workflows, low-latency RAG, and cinematic
                multimodal apps. NEXUS AI is his platform.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 md:justify-start">
                {['Agentic AI', 'RAG', 'Next.js', 'Python', 'LangChain'].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#2a2a2a] bg-[#111111] px-3 py-1 text-xs font-medium text-white"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <a
                href="https://www.linkedin.com/in/atul-choudhary-018037301/"
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass mt-5 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white md:w-auto"
              >
                <Linkedin className="h-4 w-4" />
                Connect on LinkedIn
              </a>
            </div>
          </div>
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          <Link href="/accuracy" className="text-white underline underline-offset-2">
            NEXUS AI can make mistakes
          </Link>
          . Check important info.
        </p>
      </main>
    </div>
  )
}
