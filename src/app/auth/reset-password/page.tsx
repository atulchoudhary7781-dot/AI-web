'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'

export default function ResetPasswordPage() {
  useEffect(() => {
    // Older reset links are retired; restart recovery using the OTP-based flow.
    const timer = window.setTimeout(() => { window.location.replace('/auth/forgot-password') }, 1800)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:py-16">
        <section className="liquid-panel rounded-2xl p-5 text-center sm:p-8">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-slate-300" aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-bold text-white">Restart password recovery</h1>
          <p className="mt-2 text-sm text-slate-400">Password recovery now uses a one-time email code. Taking you to the updated recovery form…</p>
          <Link href="/auth/forgot-password" className="mt-5 inline-block text-sm font-semibold text-white underline underline-offset-2">Continue now</Link>
        </section>
      </main>
    </div>
  )
}
