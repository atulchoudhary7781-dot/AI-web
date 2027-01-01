'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { completePasswordReset, requestPasswordReset } from '@/lib/apiClient'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const sendCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(''); setMessage('')
    if (!email.trim() || !email.includes('@')) return setError('Enter a valid email address.')
    setLoading(true)
    try {
      const result = await requestPasswordReset(email.trim())
      setStep('code')
      setMessage(result.message)
    } catch (err: any) {
      setError(err?.message || 'Could not send a reset code. Try again later.')
    } finally { setLoading(false) }
  }

  const finishReset = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) return setError('Enter the six-digit code from your email.')
    if (password.length < 8) return setError('New password must be at least 8 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setLoading(true)
    try {
      const result = await completePasswordReset(email.trim(), code, password)
      setMessage(result.message)
      setStep('done')
    } catch (err: any) {
      setError(err?.message || 'Could not reset the password. Check the code and try again.')
    } finally { setLoading(false) }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:py-16">
        <section className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link href="/home" className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl" aria-label="NEXUS AI home"><Sparkles className="h-5 w-5" /></Link>
          <h1 className="text-center text-2xl font-bold text-white">{step === 'done' ? 'Password changed' : 'Forgot password?'}</h1>
          <p className="mt-2 text-center text-sm text-slate-400">
            {step === 'email' ? 'We’ll send a one-time code if this email has an account.' : step === 'code' ? `Enter the code sent to ${email}, then choose a new password.` : 'Your password was changed. Sign in with your new password and email code.'}
          </p>
          {error && <p className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400" role="alert">{error}</p>}
          {message && <p className="mt-5 rounded-xl border border-[#1c3a2a] bg-[#0a1a12] px-4 py-3 text-sm text-emerald-300" role="status">{message}</p>}

          {step === 'email' && (
            <form onSubmit={sendCode} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Account email</span><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@email.com" autoComplete="email" required className="input-dark" /></label>
              <button type="submit" disabled={loading} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Send reset code'}</button>
            </form>
          )}
          {step === 'code' && (
            <form onSubmit={finishReset} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Six-digit email code</span><input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" required className="input-dark text-center text-2xl tracking-[0.5em]" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">New password</span><input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="input-dark" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Confirm new password</span><input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="input-dark" /></label>
              <button type="submit" disabled={loading || code.length !== 6} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Verify code & reset password'}</button>
              <button type="button" onClick={() => { setStep('email'); setCode(''); setPassword(''); setConfirmPassword(''); setMessage(''); setError('') }} className="w-full py-2 text-sm text-slate-400 underline">Use a different email</button>
            </form>
          )}
          {step === 'done' && <Link href="/login" className="liquid-glass-primary mt-6 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black">Back to login</Link>}
          <p className="mt-6 text-center text-sm text-slate-400"><Link href="/login" className="font-semibold text-white underline underline-offset-2">Back to login</Link></p>
        </section>
      </main>
    </div>
  )
}
