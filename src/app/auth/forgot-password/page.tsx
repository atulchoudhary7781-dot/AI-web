'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { requestPasswordReset } from '@/lib/apiClient'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (!email.trim() || !email.includes('@')) return setError('Enter a valid email address.')
    setLoading(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err: any) {
      setError(err?.message || 'Could not send the reset email. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:py-16">
        <section className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link href="/home" className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl" aria-label="NEXUS AI home">
            <Sparkles className="h-5 w-5" />
          </Link>
          <h1 className="text-center text-2xl font-bold text-white">Forgot password?</h1>
          <p className="mt-2 text-center text-sm text-slate-400">We’ll email a secure reset link if an account matches.</p>

          {error && <p className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400" role="alert">{error}</p>}
          {sent ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-xl border border-[#1c3a2a] bg-[#0a1a12] px-4 py-3 text-sm text-emerald-300" role="status">
                If an account exists for that address, a reset link has been sent. Check your inbox and spam folder.
              </p>
              <Link href="/login" className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black">Back to login</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-white">Email</span>
                <input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@email.com" autoComplete="email" required className="input-dark" />
              </label>
              <button type="submit" disabled={loading} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Send reset link'}
              </button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-slate-400"><Link href="/login" className="font-semibold text-white underline underline-offset-2">Back to login</Link></p>
        </section>
      </main>
    </div>
  )
}
